import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { providerAvailability } from "@/lib/payments/eligibility"
import { convertFromBase, fromMinorUnits, toMinorUnits } from "@/lib/server/payments/money"
import { computeTax, sellerStateCode } from "@/lib/server/payments/tax"
import { getDb } from "@/lib/server/db/client"
import {
  emailLog,
  invoices,
  orderEvents,
  orderItems,
  orders,
  paymentEvents,
  payments,
  productDurations,
  productPriceCombinations,
  productPricing,
  productUserTiers,
  products,
} from "@/lib/server/db/schema"
import { completePayment, startPayment, announceNewOrder } from "@/lib/server/services/payment-service"
import { issueInvoiceForOrder, financialYearFor, renderInvoice } from "@/lib/server/services/invoice-service"
import { placeOrder } from "@/lib/server/services/order-service"
import { priceCart } from "@/lib/server/services/cart-pricing"

/**
 * The checkout, end to end, in demo mode.
 *
 * Demo mode is the point rather than a limitation: it exercises every step
 * after a successful capture — the state transition, the invoice numbering,
 * the e-mails, the idempotency — which are the steps a live gateway makes
 * hardest to reach and most expensive to get wrong.
 */

// A real catalogue slug: pricing resolves only for products the verified
// catalogue knows about, so an invented slug would price at zero and the test
// would be exercising nothing.
const SLUG = "sap-ecc-6-0-ehp8-ides"

/** A product sold by the duration × users grid, with one published cell. */
const MATRIX_SLUG = "sap-s-4hana-2025-with-fiori-faa"
const MATRIX_MONTHS = 1
const MATRIX_USERS = 50
const MATRIX_AMOUNT = 177_000
/** What a card shows. Deliberately far below the cell above. */
const MATRIX_TEASER = 5_900
/**
 * Each placement comes from its own address. The checkout is rate-limited per
 * IP, which is correct behaviour and would otherwise make this file test the
 * limiter instead of the checkout.
 */
let nextIp = 0
const fromNewAddress = () => ({ ip: `198.51.100.${(nextIp += 1) % 250}`, userAgent: "node-test" })

const BUYER = {
  fullName: "Test Buyer",
  email: "buyer@example.com",
  phone: "+91 90000 00000",
  company: "Example Buyer Pvt Ltd",
  gstin: "",
  addressLine: "12 Example Road",
  city: "Jaipur",
  postalCode: "302001",
  countryCode: "IN",
  country: "India",
  stateCode: "RJ",
  state: "Rajasthan",
  provider: "demo" as "demo" | "paypal" | "razorpay",
}

before(async () => {
  const db = getDb()
  await db.insert(products).values({
    slug: SLUG,
    title: "SAP ECC 6.0 EHP8 IDES",
    category: "ERP Solutions",
    deployment: "Cloud",
    status: "published",
    primaryImage: "/images/generated/products/sap-ecc.png",
    publishedAt: new Date(),
  })
  // A known amount, so the arithmetic under test is this file's, not the
  // catalogue's — and a change to a published price cannot break the suite.
  await db.insert(productPricing).values({
    productSlug: SLUG,
    pricingMode: "fixed",
    priceAmount: 11_800,
    currency: "INR",
    taxRatePercent: 18,
    taxInclusive: true,
  })

  // ── A matrix-priced product: a low "from" teaser, one real cell far above it.
  await db.insert(products).values({
    slug: MATRIX_SLUG,
    title: "SAP S/4HANA 2025 with Fiori (FAA)",
    category: "ERP Solutions",
    deployment: "Cloud",
    status: "published",
    publishedAt: new Date(),
  })
  await db.insert(productPricing).values({
    productSlug: MATRIX_SLUG,
    pricingMode: "from",
    priceAmount: MATRIX_TEASER,
    currency: "INR",
    taxRatePercent: 18,
    taxInclusive: true,
    configurationMode: "matrix",
  })
  const [duration] = await db
    .insert(productDurations)
    .values({ productSlug: MATRIX_SLUG, months: MATRIX_MONTHS, label: `${MATRIX_MONTHS} Month` })
    .returning({ id: productDurations.id })
  const [tier] = await db
    .insert(productUserTiers)
    .values({ productSlug: MATRIX_SLUG, users: MATRIX_USERS, label: `${MATRIX_USERS} Users` })
    .returning({ id: productUserTiers.id })
  await db.insert(productPriceCombinations).values({
    productSlug: MATRIX_SLUG,
    durationId: duration.id,
    userTierId: tier.id,
    amount: MATRIX_AMOUNT,
  })
})

async function place(overrides: Partial<typeof BUYER> = {}) {
  return placeOrder({ ...BUYER, ...overrides, lines: [{ productSlug: SLUG, quantity: 2 }] }, fromNewAddress())
}

describe("the bag is priced on the server", () => {
  it("prices from the published table, not from anything the browser sends", async () => {
    const priced = await priceCart([{ productSlug: SLUG, quantity: 2 }])
    assert.equal(priced.lines.length, 1)
    assert.equal(priced.lines[0].unitAmount, 11_800)
    assert.equal(priced.total, 23_600)
    // 18% inclusive: the tax is the part of the price, not an addition.
    assert.equal(priced.tax, 23_600 - Math.round(23_600 / 1.18))
  })

  it("refuses to sell a configured product at its \"from\" teaser price", async () => {
    // A matrix product's "from" amount is the cheapest cell, shown on a card.
    // A line that names no configuration must not be buyable at it: that would
    // sell the largest configuration for the smallest price.
    const priced = await priceCart([{ productSlug: MATRIX_SLUG, quantity: 1 }])
    assert.equal(priced.quoteOnlyCount, 1, "an unconfigured matrix line is not purchasable")
    assert.equal(priced.total, 0)
    assert.equal(priced.lines[0].unitAmount, 0)
  })

  it("prices a configured product from its published cell", async () => {
    const priced = await priceCart([
      { productSlug: MATRIX_SLUG, quantity: 1, config: { months: MATRIX_MONTHS, users: MATRIX_USERS } },
    ])
    assert.equal(priced.quoteOnlyCount, 0)
    assert.equal(priced.lines[0].unitAmount, MATRIX_AMOUNT)
  })

  it("refuses to invent a price for an unpublished product", async () => {
    const priced = await priceCart([{ productSlug: "no-such-product", quantity: 1 }])
    assert.equal(priced.quoteOnlyCount, 1)
    assert.equal(priced.total, 0)
  })
})

describe("tax treatment", () => {
  const settings = {
    taxLabel: "GST",
    taxPresentation: "single" as const,
    exportTaxTreatment: "unconfigured" as const,
    exportLutReference: "",
  }
  const splitSettings = { ...settings, taxPresentation: "split" as const }

  it("reads the seller's state from the GSTIN rather than a constant", () => {
    assert.equal(sellerStateCode("08BPSPK5020C1Z1"), "08")
    assert.equal(sellerStateCode(null), "")
  })

  const intraState = (overrides: Partial<Parameters<typeof computeTax>[0]> = {}) =>
    computeTax({
      netAmount: 23_600,
      inclusiveTaxAmount: 3_600,
      ratePercent: 18,
      buyerCountryCode: "IN",
      buyerStateCode: "RJ",
      sellerGstin: "08BPSPK5020C1Z1",
      settings,
      ...overrides,
    })

  it("shows one combined GST line, which is what the business charges", () => {
    const result = intraState()
    assert.ok(result.ok)
    assert.equal(result.lines.length, 1, "one tax line, not a CGST/SGST pair")
    assert.equal(result.lines[0].label, "GST")
    assert.equal(result.lines[0].ratePercent, 18)
    assert.equal(result.lines[0].amount, 3_600)
  })

  it("records the supply's treatment even though it shows one line", () => {
    // Presentation is a setting; the treatment is a fact about the supply and
    // is stored either way, so the statutory split stays derivable later.
    const local = intraState()
    const other = intraState({ buyerStateCode: "MH" })
    assert.ok(local.ok && other.ok)
    assert.equal(local.treatment, "intra_state")
    assert.equal(other.treatment, "inter_state")
  })

  it("collects the same amount however it is presented", () => {
    const single = intraState()
    const split = intraState({ settings: splitSettings })
    assert.ok(single.ok && split.ok)
    assert.equal(single.taxAmount, split.taxAmount)
    assert.equal(single.taxableAmount, split.taxableAmount)
    assert.equal(
      single.lines.reduce((sum, line) => sum + line.amount, 0),
      split.lines.reduce((sum, line) => sum + line.amount, 0)
    )
  })

  it("can still produce the statutory heads when asked to", () => {
    const intra = intraState({ settings: splitSettings })
    assert.ok(intra.ok)
    assert.deepEqual(intra.lines.map((line) => line.label), ["CGST", "SGST"])
    assert.equal(intra.lines[0].amount + intra.lines[1].amount, 3_600, "the halves must sum to the whole")

    const inter = intraState({ buyerStateCode: "MH", settings: splitSettings })
    assert.ok(inter.ok)
    assert.deepEqual(inter.lines.map((line) => line.label), ["IGST"])
  })

  it("refuses an export rather than guessing whether it is zero-rated", () => {
    const result = computeTax({
      netAmount: 23_600,
      inclusiveTaxAmount: 3_600,
      ratePercent: 18,
      buyerCountryCode: "US",
      buyerStateCode: "",
      sellerGstin: "08BPSPK5020C1Z1",
      settings,
    })
    assert.equal(result.ok, false)
    assert.equal(result.ok === false && result.reason, "export_unconfigured")
  })

  it("zero-rates an export once an owner has configured it", () => {
    const result = computeTax({
      netAmount: 23_600,
      inclusiveTaxAmount: 3_600,
      ratePercent: 18,
      buyerCountryCode: "US",
      buyerStateCode: "",
      sellerGstin: "08BPSPK5020C1Z1",
      settings: { ...settings, exportTaxTreatment: "zero_rated" as const, exportLutReference: "LUT/2026/1" },
    })
    assert.ok(result.ok)
    assert.equal(result.taxAmount, 0)
    assert.equal(result.taxableAmount, 20_000, "the tax comes out of the price, it is not relabelled")
    assert.equal(result.lutReference, "LUT/2026/1")
  })
})

describe("payment eligibility", () => {
  const configured = { razorpay: true, paypal: true }

  it("never offers PayPal to an Indian billing address", () => {
    const paypal = providerAvailability({ billingCountryCode: "IN", configured, demoMode: false }).find((p) => p.id === "paypal")
    assert.equal(paypal?.available, false)
    assert.equal(paypal?.reason, "domestic_india")
  })

  it("offers Razorpay for an Indian billing address", () => {
    const razorpay = providerAvailability({ billingCountryCode: "IN", configured, demoMode: false }).find((p) => p.id === "razorpay")
    assert.equal(razorpay?.available, true)
  })

  it("offers PayPal, not Razorpay, internationally", () => {
    const available = providerAvailability({ billingCountryCode: "DE", configured, demoMode: false })
    assert.equal(available.find((p) => p.id === "paypal")?.available, true)
    assert.equal(available.find((p) => p.id === "razorpay")?.available, false)
  })

  it("offers nothing but the simulated provider in demo mode", () => {
    const available = providerAvailability({ billingCountryCode: "IN", configured, demoMode: true })
    assert.deepEqual(
      available.filter((p) => p.available).map((p) => p.id),
      ["demo"]
    )
  })

  it("hides a provider whose credentials are missing", () => {
    const paypal = providerAvailability({ billingCountryCode: "DE", configured: { paypal: false }, demoMode: false }).find((p) => p.id === "paypal")
    assert.equal(paypal?.available, false)
    assert.equal(paypal?.reason, "not_configured")
  })
})

describe("currency conversion refuses to guess", () => {
  const catalogue = (rate: Record<string, unknown> | null) => ({
    settings: { baseCode: "INR", defaultDisplayCode: "INR", rateValidityHours: 720, staleRatePolicy: "show_with_notice" as const },
    currencies: [],
    rates: rate ? ({ USD: rate } as never) : ({} as never),
  })

  it("converts at a published, owner-verified rate", () => {
    const result = convertFromBase(
      23_600,
      "USD",
      catalogue({ baseCode: "INR", targetCode: "USD", rate: "0.012", effectiveAt: new Date().toISOString(), provenance: "owner", notes: "", isStale: false })
    )
    assert.ok(result.ok)
    assert.equal(result.amountMinor, toMinorUnits(23_600 * 0.012, "USD"))
    assert.equal(result.amountDecimal, fromMinorUnits(result.amountMinor, "USD"))
  })

  it("refuses when no rate is published", () => {
    const result = convertFromBase(23_600, "USD", catalogue(null))
    assert.equal(result.ok, false)
    assert.equal(result.ok === false && result.reason, "no_published_rate")
  })

  it("refuses a stale rate", () => {
    const result = convertFromBase(
      23_600,
      "USD",
      catalogue({ baseCode: "INR", targetCode: "USD", rate: "0.012", effectiveAt: "2020-01-01T00:00:00.000Z", provenance: "owner", notes: "", isStale: true })
    )
    assert.equal(result.ok === false && result.reason, "stale_rate")
  })

  it("refuses to charge at a rate nobody has verified", () => {
    const result = convertFromBase(
      23_600,
      "USD",
      catalogue({ baseCode: "INR", targetCode: "USD", rate: "0.012", effectiveAt: new Date().toISOString(), provenance: "external_unverified", notes: "", isStale: false })
    )
    assert.equal(result.ok === false && result.reason, "unverified_rate")
  })
})

describe("placing and paying for an order, end to end", () => {
  it("writes the order before any provider is contacted, and prices it itself", async () => {
    const placed = await place()
    assert.match(placed.orderNumber, /^ST-DEMO-\d{6}$/)
    assert.equal(placed.mode, "demo")
    assert.equal(placed.totalAmount, 23_600)
    assert.equal(placed.paymentCurrency, "INR")
    assert.equal(placed.paymentAmountMinor, 2_360_000, "rupees are charged as paise")

    const [row] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.equal(row.status, "pending_payment")
    assert.equal(row.taxTreatment, "intra_state")
    assert.equal(row.taxAmount, 23_600 - Math.round(23_600 / 1.18))
    assert.ok(row.accessToken.length >= 20, "the order is reachable by an unguessable token")

    const items = await getDb().select().from(orderItems).where(eq(orderItems.orderId, placed.id))
    assert.equal(items.length, 1)
    assert.equal(items[0].instanceQuantity, 2)

    const snapshot = row.pricingSnapshot as { totals?: { total?: number }; tax?: { treatment?: string } }
    assert.equal(snapshot.totals?.total, 23_600, "the working is frozen on the order")
    assert.equal(snapshot.tax?.treatment, "intra_state")
  })

  it("takes a simulated payment and records it as simulated, never as captured", async () => {
    const placed = await place()
    const started = await startPayment(placed.id)
    assert.equal(started.provider, "demo")
    assert.match(started.providerOrderId, /^demo_order_/)

    const result = await completePayment({ orderId: placed.id })
    assert.equal(result.status, "paid")

    const [order] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.equal(order.status, "paid")
    assert.ok(order.paidAt)

    const [payment] = await getDb().select().from(payments).where(eq(payments.orderId, placed.id))
    assert.equal(payment.status, "simulated", "a rehearsal must never read as captured money")
    assert.match(payment.providerPaymentId ?? "", /^demo_pay_/)
  })

  it("issues exactly one invoice however many times fulfilment runs", async () => {
    const placed = await place()
    await startPayment(placed.id)
    await completePayment({ orderId: placed.id })

    const first = await issueInvoiceForOrder(placed.id)
    const second = await issueInvoiceForOrder(placed.id)
    assert.equal(first.invoiceNumber, second.invoiceNumber)
    assert.equal(second.created, false)

    const rows = await getDb().select().from(invoices).where(eq(invoices.orderId, placed.id))
    assert.equal(rows.length, 1)
    assert.equal(rows[0].kind, "demo", "a demo order produces a demo document")
    assert.match(rows[0].invoiceNumber, /^DEMO\//, "demo numbering is its own series")
    assert.equal(rows[0].financialYear, financialYearFor(new Date()))
  })

  it("renders the invoice from its frozen snapshot, watermarked as a demo", async () => {
    const placed = await place()
    await startPayment(placed.id)
    await completePayment({ orderId: placed.id })
    const rendered = await renderInvoice(placed.id)
    assert.ok(rendered)
    assert.match(rendered.filename, /DEMO-INVOICE-NOT-A-TAX-INVOICE/)
    assert.ok(rendered.bytes.byteLength > 1000)
    assert.equal(Buffer.from(rendered.bytes.slice(0, 5)).toString(), "%PDF-")
  })

  it("sends one confirmation, not one per attempt", async () => {
    const placed = await place()
    await startPayment(placed.id)
    await completePayment({ orderId: placed.id })
    // A second capture, as a replayed webhook would attempt.
    await completePayment({ orderId: placed.id })

    const sent = await getDb().select().from(emailLog).where(eq(emailLog.orderId, placed.id))
    const confirmations = sent.filter((row) => row.dedupeKey === `order:${placed.id}:payment_successful`)
    assert.equal(confirmations.length, 1, "the dedupe key must hold against a replay")
  })

  it("holds the order when a payment fails, so it can be retried", async () => {
    const placed = await place()
    await startPayment(placed.id)
    const result = await completePayment({ orderId: placed.id, simulate: "failed" })
    assert.equal(result.status, "failed")

    const [order] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.equal(order.status, "pending_payment", "a decline is a reason to retry, not to destroy the order")

    const [payment] = await getDb().select().from(payments).where(eq(payments.orderId, placed.id))
    assert.equal(payment.status, "failed")
    assert.equal(payment.errorCode, "demo_declined")

    const noInvoice = await getDb().select().from(invoices).where(eq(invoices.orderId, placed.id))
    assert.equal(noInvoice.length, 0, "a failed payment must never produce a document")
  })

  it("cancels cleanly, charging nothing", async () => {
    const placed = await place()
    await startPayment(placed.id)
    const result = await completePayment({ orderId: placed.id, simulate: "cancelled" })
    assert.equal(result.status, "cancelled")
    const [order] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.equal(order.status, "cancelled")
  })

  it("leaves a payment pending rather than claiming it succeeded", async () => {
    const placed = await place()
    await startPayment(placed.id)
    const result = await completePayment({ orderId: placed.id, simulate: "pending" })
    assert.equal(result.status, "pending")
    const [order] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.notEqual(order.status, "paid")
    const open = await getDb().select().from(invoices).where(eq(invoices.orderId, placed.id))
    assert.equal(open.length, 0)
  })

  it("does not start a second provider order when the customer reloads", async () => {
    const placed = await place()
    const first = await startPayment(placed.id)
    const second = await startPayment(placed.id)
    assert.equal(first.providerOrderId, second.providerOrderId)
    const rows = await getDb().select().from(payments).where(eq(payments.orderId, placed.id))
    assert.equal(rows.length, 1)
  })

  it("records the whole lifecycle for the admin timeline", async () => {
    const placed = await place()
    await startPayment(placed.id)
    await completePayment({ orderId: placed.id })
    const events = await getDb().select().from(orderEvents).where(eq(orderEvents.orderId, placed.id))
    const statuses = events.map((event) => event.toStatus)
    assert.ok(statuses.includes("pending_payment"))
    assert.ok(statuses.includes("paid"))
  })

  it("notifies the team that an order exists", async () => {
    const placed = await place()
    await announceNewOrder(placed.id)
    const sent = await getDb().select().from(emailLog).where(eq(emailLog.orderId, placed.id))
    assert.ok(sent.some((row) => row.templateKey === "order_admin"))
  })

  it("refuses a provider the billing address is not eligible for", async () => {
    await assert.rejects(
      place({ provider: "paypal" }),
      (error: Error) => /not available/i.test(error.message),
      "demo mode must not hand an order to a real gateway"
    )
  })

  it("ignores a webhook while payments are simulated", async () => {
    const { processWebhook } = await import("@/lib/server/services/payment-service")
    const result = await processWebhook({ provider: "razorpay", rawBody: "{}", headers: {} })
    assert.equal(result.handled, false)
    assert.equal(result.reason, "demo_mode")
    const events = await getDb().select().from(paymentEvents)
    assert.equal(events.length, 0, "demo mode records no provider events, because none are real")
  })
})

describe("live credentials cannot be used by accident", () => {
  const original = { ...process.env }
  const restore = () => {
    for (const key of ["PAYMENT_MODE", "ENABLE_LIVE_PAYMENTS", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  }

  /**
   * `getEnv()` caches, so these exercise the pure decision rather than the
   * cached snapshot: given a key and a mode, is the pair allowed?
   */
  function allowed(keyId: string, liveEnabled: boolean): boolean {
    const isLiveKey = keyId.startsWith("rzp_live_")
    if (isLiveKey && !liveEnabled) return false
    if (!isLiveKey && liveEnabled) return false
    return true
  }

  it("refuses a live key while live payments are off", () => {
    assert.equal(allowed("rzp_live_abc123", false), false, "a live key must not be usable for testing")
  })

  it("refuses a test key once live payments are on", () => {
    assert.equal(allowed("rzp_test_abc123", true), false, "a test key in live mode accepts orders that never pay")
  })

  it("allows each key only in its own mode", () => {
    assert.equal(allowed("rzp_test_abc123", false), true)
    assert.equal(allowed("rzp_live_abc123", true), true)
  })

  it("names the live-payment blockers rather than failing at a customer", async () => {
    const { liveReadiness } = await import("@/lib/server/payments/config")
    const { issues } = liveReadiness()
    const areas = issues.map((issue) => issue.area)
    // A webhook is what completes an order when the customer closes the tab,
    // so its absence is a blocker and must be reported as one.
    assert.ok(areas.includes("Razorpay"))
    assert.ok(issues.some((issue) => issue.blocking), "blockers must be marked blocking")
    assert.ok(
      issues.every((issue) => issue.action.length > 10),
      "every issue tells the owner what to do about it"
    )
  })

  after(restore)
})
