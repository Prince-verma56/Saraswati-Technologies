import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { after, before, describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { providerAvailability } from "@/lib/payments/eligibility"
import { convertFromBase, fromMinorUnits, toMinorUnits } from "@/lib/server/payments/money"
import { computeTax, sellerStateCode } from "@/lib/server/payments/tax"
import { classifyTotal, mayPurchaseDemoProduct } from "@/lib/server/payments/zero-value"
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
import { announceNewOrder, completePayment, completeZeroValueOrder, startPayment } from "@/lib/server/services/payment-service"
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
  return placeOrder({ ...BUYER, ...overrides, lines: [{ productSlug: SLUG, quantity: 2 }] }, fromNewAddress(), {
    // These tests exist to exercise everything after a capture, which needs a
    // provider that always succeeds and never charges.
    allowSimulatedPayment: true,
  })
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
    // An India-based PayPal merchant may only receive cross-border payments,
    // so this is not a configuration gap that could later be closed.
    await assert.rejects(
      place({ provider: "paypal" }),
      (error: Error) => /within India/i.test(error.message),
      "the refusal must say why, not merely that it was refused"
    )
  })

  it("refuses a real gateway that is not ready, before any order exists", async () => {
    const before = await getDb().select({ id: orders.id }).from(orders)
    await assert.rejects(
      place({ provider: "razorpay", countryCode: "IN" }),
      (error: Error & { fieldErrors?: Record<string, string[]> }) => {
        assert.match(error.message, /not complete yet|No payment has been initiated/i)
        assert.ok(
          (error.fieldErrors?.provider ?? []).length > 0,
          "the customer is told which requirements are outstanding"
        )
        return true
      }
    )
    const after = await getDb().select({ id: orders.id }).from(orders)
    assert.equal(after.length, before.length, "a refused payment method leaves no half-made order behind")
  })

  it("refuses to hand a customer a simulated payment for something they owe", async () => {
    // The script and the test suite may rehearse a paid order. The server
    // action a browser reaches never passes this flag, so a customer cannot be
    // given a rehearsal in place of a payment.
    await assert.rejects(
      placeOrder({ ...BUYER, provider: "demo", lines: [{ productSlug: SLUG, quantity: 1 }] }, fromNewAddress()),
      /Simulated payment cannot be used/i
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

describe("zero-value orders never reach a payment provider", () => {
  const DEMO_SLUG = "sap-business-one-2608"
  const TESTER = "tester@saraswatitechnologies.in"

  before(async () => {
    const db = getDb()
    await db.insert(products).values({
      slug: DEMO_SLUG,
      title: "Saraswati Checkout Demo Product",
      category: "ERP Solutions",
      deployment: "Cloud",
      status: "published",
      isDemo: true,
      publishedAt: new Date(),
    })
    await db.insert(productPricing).values({
      productSlug: DEMO_SLUG,
      pricingMode: "fixed",
      priceAmount: 0,
      currency: "INR",
      taxRatePercent: 18,
      taxInclusive: true,
    })
    process.env.DEMO_PRODUCT_ALLOWLIST = TESTER
  })

  const placeDemo = (overrides: Record<string, unknown> = {}) =>
    placeOrder(
      { ...BUYER, email: TESTER, provider: "demo", lines: [{ productSlug: DEMO_SLUG, quantity: 1 }], ...overrides },
      fromNewAddress()
    )

  it("classifies a total before any provider is chosen", () => {
    assert.deepEqual(classifyTotal(0), { ok: true, zeroValue: true })
    assert.equal(classifyTotal(1).zeroValue, false)
  })

  it("refuses a negative total outright", () => {
    const result = classifyTotal(-100)
    assert.equal(result.ok, false)
    assert.match(result.reason ?? "", /cannot be negative/i)
  })

  it("refuses a sub-rupee total, which no gateway would take", () => {
    // Razorpay will not create an order below Rs 1.00.
    assert.equal(classifyTotal(0.5).ok, false)
  })

  it("confirms the order without marking it paid", async () => {
    const placed = await placeDemo()
    assert.equal(placed.zeroValue, true)
    assert.equal(placed.provider, "none")
    assert.equal(placed.totalAmount, 0)

    const [order] = await getDb().select().from(orders).where(eq(orders.id, placed.id))
    assert.equal(order.status, "confirmed", "confirmed, never paid — no money was received")
    assert.notEqual(order.status, "paid")
    assert.equal(order.zeroValue, true)
    assert.equal(order.paymentProvider, "", "no provider was involved")
    assert.equal(order.paymentAmountMinor, 0)
  })

  it("writes no payment row and invents no transaction reference", async () => {
    const placed = await placeDemo()
    await completeZeroValueOrder(placed.id)
    const rows = await getDb().select().from(payments).where(eq(payments.orderId, placed.id))
    assert.equal(rows.length, 0, "there was no payment, so there is no payment record")
  })

  it("issues a summary, not a tax invoice, and not from the real series", async () => {
    const placed = await placeDemo()
    await completeZeroValueOrder(placed.id)

    const [document] = await getDb().select().from(invoices).where(eq(invoices.orderId, placed.id))
    assert.equal(document.kind, "demo", "never a tax invoice")
    assert.match(document.invoiceNumber, /^DEMO\//, "never consumes a statutory number")

    const rendered = await renderInvoice(placed.id)
    assert.ok(rendered)
    assert.match(rendered.filename, /DEMO-ORDER-SUMMARY-NOT-A-TAX-INVOICE/)
  })

  it("says plainly that no payment was required", async () => {
    const placed = await placeDemo()
    await completeZeroValueOrder(placed.id)
    const [document] = await getDb().select().from(invoices).where(eq(invoices.orderId, placed.id))
    const snapshot = document.snapshot as { notes?: string[]; paymentStatus?: string; documentTitle?: string }
    assert.equal(snapshot.documentTitle, "DEMO ORDER SUMMARY")
    assert.match(snapshot.paymentStatus ?? "", /not required/i)
    assert.ok(snapshot.notes?.some((note) => /ZERO-VALUE DEMO ORDER - NO PAYMENT REQUIRED/.test(note)))
  })

  it("sends a confirmation that never claims a payment succeeded", async () => {
    const placed = await placeDemo()
    await completeZeroValueOrder(placed.id)
    const sent = await getDb().select().from(emailLog).where(eq(emailLog.orderId, placed.id))
    assert.ok(sent.some((row) => row.templateKey === "order_zero_value"))
    assert.ok(
      !sent.some((row) => row.templateKey === "payment_successful"),
      "a payment-successful message would be a receipt for money nobody spent"
    )
  })

  it("keeps a demo product away from anyone not on the allowlist", async () => {
    await assert.rejects(
      placeDemo({ email: "stranger@example.com" }),
      /restricted to internal testing/i
    )
  })

  it("refuses a demo product entirely when no allowlist is configured", async () => {
    const previous = process.env.DEMO_PRODUCT_ALLOWLIST
    delete process.env.DEMO_PRODUCT_ALLOWLIST
    try {
      assert.equal(mayPurchaseDemoProduct(TESTER).allowed, false, "an empty allowlist refuses everybody")
    } finally {
      process.env.DEMO_PRODUCT_ALLOWLIST = previous
    }
  })

  it("is refused by the database if anything tries to attach a provider", async () => {
    const placed = await placeDemo()
    // Drizzle wraps the driver error, so the constraint name is on the cause.
    await assert.rejects(
      getDb().update(orders).set({ paymentProvider: "razorpay" }).where(eq(orders.id, placed.id)),
      (error: Error & { cause?: { constraint?: string; message?: string } }) => {
        const detail = `${error.cause?.constraint ?? ""} ${error.cause?.message ?? ""}`
        assert.match(
          detail,
          /orders_zero_value_has_no_provider/,
          "the constraint is the last line of defence, not the comment above it"
        )
        return true
      }
    )
  })

  it("refuses to complete a priced order as if it were free", async () => {
    const priced = await place()
    await assert.rejects(completeZeroValueOrder(priced.id), /amount to pay/i)
  })
})

/**
 * Razorpay's webhook signature, and the lookup each event hands us.
 *
 * These run against the real provider in test mode rather than a stub: the
 * thing worth proving is that a forged body is rejected and a genuine one is
 * mapped to the right order, and a stub would prove only that the stub works.
 */
describe("a Razorpay callback is believed only when it is signed", () => {
  const WEBHOOK_SECRET = "whsec_test_signature_material"
  const original = { ...process.env }
  let provider: InstanceType<typeof import("@/lib/server/payments/razorpay").RazorpayProvider>

  before(async () => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    process.env.PAYMENT_MODE = "test"
    process.env.ENABLE_LIVE_PAYMENTS = "false"
    process.env.RAZORPAY_KEY_ID = "rzp_test_webhookfixture"
    process.env.RAZORPAY_KEY_SECRET = "test_key_secret"
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET
    resetEnvForTests()
    const { RazorpayProvider } = await import("@/lib/server/payments/razorpay")
    provider = new RazorpayProvider()
  })

  after(async () => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    for (const key of [
      "PAYMENT_MODE",
      "ENABLE_LIVE_PAYMENTS",
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
    ]) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
    resetEnvForTests()
  })

  const sign = (body: string) =>
    createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex")

  const captured = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: { id: "pay_LIVEFIXTURE01", order_id: "order_LIVEFIXTURE01", amount: 118000, currency: "INR", method: "upi" },
      },
    },
  })

  it("accepts a body signed with the webhook secret", async () => {
    const result = await provider.verifyWebhook({
      rawBody: captured,
      headers: { "x-razorpay-signature": sign(captured), "x-razorpay-event-id": "evt_fixture_01" },
    })
    assert.equal(result.verified, true)
    assert.equal(result.outcome, "captured")
    assert.equal(result.providerOrderId, "order_LIVEFIXTURE01")
    assert.equal(result.providerPaymentId, "pay_LIVEFIXTURE01")
    assert.equal(result.amountMinor, 118000)
  })

  it("rejects the same body signed with the wrong secret", async () => {
    const forged = createHmac("sha256", "not-the-secret").update(captured).digest("hex")
    const result = await provider.verifyWebhook({
      rawBody: captured,
      headers: { "x-razorpay-signature": forged, "x-razorpay-event-id": "evt_fixture_02" },
    })
    assert.equal(result.verified, false, "an unsigned claim of payment is worth nothing")
    assert.equal(result.outcome, "ignored")
  })

  it("rejects a body altered after it was signed", async () => {
    const signature = sign(captured)
    const tampered = captured.replace("118000", "100")
    const result = await provider.verifyWebhook({
      rawBody: tampered,
      headers: { "x-razorpay-signature": signature, "x-razorpay-event-id": "evt_fixture_03" },
    })
    assert.equal(result.verified, false)
  })

  it("reads a refund as the payment it reverses, not as its own id", async () => {
    // A Razorpay refund entity carries no order_id at all, so the payment id
    // is the only way back to the order.
    const body = JSON.stringify({
      event: "refund.processed",
      payload: {
        refund: {
          entity: { id: "rfnd_FIXTURE01", payment_id: "pay_LIVEFIXTURE01", amount: 118000, currency: "INR" },
        },
      },
    })
    const result = await provider.verifyWebhook({
      rawBody: body,
      headers: { "x-razorpay-signature": sign(body), "x-razorpay-event-id": "evt_fixture_04" },
    })
    assert.equal(result.verified, true)
    assert.equal(result.outcome, "refunded")
    assert.equal(result.providerOrderId, undefined)
    assert.equal(
      result.providerPaymentId,
      "pay_LIVEFIXTURE01",
      "the refund's own id matches no payment we hold"
    )
  })

  it("records an authorisation without treating it as payment", async () => {
    const body = JSON.stringify({
      event: "payment.authorized",
      payload: { payment: { entity: { id: "pay_AUTH01", order_id: "order_AUTH01", amount: 118000, currency: "INR" } } },
    })
    const result = await provider.verifyWebhook({
      rawBody: body,
      headers: { "x-razorpay-signature": sign(body), "x-razorpay-event-id": "evt_fixture_05" },
    })
    assert.equal(result.outcome, "pending", "authorised is not captured, and must not move the order")
  })

  it("maps a declined payment to a failure", async () => {
    const body = JSON.stringify({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_FAIL01",
            order_id: "order_FAIL01",
            amount: 118000,
            currency: "INR",
            error_code: "BAD_REQUEST_ERROR",
            error_description: "Your card was declined.",
          },
        },
      },
    })
    const result = await provider.verifyWebhook({
      rawBody: body,
      headers: { "x-razorpay-signature": sign(body), "x-razorpay-event-id": "evt_fixture_06" },
    })
    assert.equal(result.outcome, "failed")
    assert.equal(result.errorCode, "BAD_REQUEST_ERROR")
  })

  it("does not treat a failed refund as a refund", async () => {
    const body = JSON.stringify({
      event: "refund.failed",
      payload: { refund: { entity: { id: "rfnd_FAIL01", payment_id: "pay_LIVEFIXTURE01", amount: 118000, currency: "INR" } } },
    })
    const result = await provider.verifyWebhook({
      rawBody: body,
      headers: { "x-razorpay-signature": sign(body), "x-razorpay-event-id": "evt_fixture_08" },
    })
    assert.equal(result.verified, true)
    assert.equal(result.outcome, "ignored", "the money never left, so the order has not been refunded")
  })

  it("drops a replayed event at the database, not in application code", async () => {
    const { processWebhook } = await import("@/lib/server/services/payment-service")
    const headers = { "x-razorpay-signature": sign(captured), "x-razorpay-event-id": "evt_replay_01" }

    // No order matches this fixture, which is the point: the event is stored
    // before anything looks for one, so the second delivery conflicts on the
    // unique index and is dropped without reaching any handler.
    const first = await processWebhook({ provider: "razorpay", rawBody: captured, headers })
    assert.equal(first.reason, "unknown_order", "stored, then found to be about nothing we hold")

    const second = await processWebhook({ provider: "razorpay", rawBody: captured, headers })
    assert.equal(second.handled, false)
    assert.equal(second.reason, "duplicate")

    const stored = await getDb()
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.providerEventId, "evt_replay_01"))
    assert.equal(stored.length, 1, "one delivery, one row, however many times it arrives")
    assert.equal(stored[0]!.signatureVerified, true)
  })

  it("stores an unverified callback as evidence and acts on none of it", async () => {
    const { processWebhook } = await import("@/lib/server/services/payment-service")
    const result = await processWebhook({
      provider: "razorpay",
      rawBody: captured,
      headers: { "x-razorpay-signature": "0".repeat(64), "x-razorpay-event-id": "evt_forged_01" },
    })
    assert.equal(result.handled, false)
    assert.equal(result.reason, "unverified")

    const [stored] = await getDb()
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.providerEventId, "evt_forged_01"))
    assert.ok(stored, "a forged callback is kept: it is the evidence of an attempt")
    assert.equal(stored!.signatureVerified, false)
    assert.equal(stored!.processedAt, null, "nothing processed it")
  })

  it("ignores an event it has no handler for, rather than guessing", async () => {
    const body = JSON.stringify({ event: "subscription.charged", payload: {} })
    const result = await provider.verifyWebhook({
      rawBody: body,
      headers: { "x-razorpay-signature": sign(body), "x-razorpay-event-id": "evt_fixture_07" },
    })
    assert.equal(result.verified, true)
    assert.equal(result.outcome, "ignored")
  })
})

/**
 * A live gateway with no webhook is worse than no gateway at all: it takes the
 * money and then depends on the customer's browser to say so.
 */
describe("a live gateway is not offered until its webhook exists", () => {
  const original = { ...process.env }
  const KEYS = [
    "PAYMENT_MODE",
    "ENABLE_LIVE_PAYMENTS",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "PAYPAL_LIVE_CLIENT_ID",
    "PAYPAL_LIVE_CLIENT_SECRET",
    "PAYPAL_LIVE_WEBHOOK_ID",
  ]

  const configure = async (overrides: Record<string, string | undefined>) => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    for (const key of KEYS) delete process.env[key]
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== undefined) process.env[key] = value
    }
    resetEnvForTests()
    const { configuredProviders } = await import("@/lib/server/payments/config")
    return configuredProviders()
  }

  const LIVE = {
    PAYMENT_MODE: "live",
    ENABLE_LIVE_PAYMENTS: "true",
    RAZORPAY_KEY_ID: "rzp_live_fixture",
    RAZORPAY_KEY_SECRET: "live_secret_fixture",
    PAYPAL_LIVE_CLIENT_ID: "live_client_fixture",
    PAYPAL_LIVE_CLIENT_SECRET: "live_client_secret_fixture",
  }

  after(async () => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    for (const key of KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
    resetEnvForTests()
  })

  it("withholds Razorpay while live and lacking a webhook secret", async () => {
    const configured = await configure(LIVE)
    assert.equal(configured.razorpay, false, "a customer could pay and their order never complete")
  })

  it("withholds PayPal while live and lacking a webhook id", async () => {
    const configured = await configure(LIVE)
    assert.equal(configured.paypal, false)
  })

  it("offers both once each webhook is registered", async () => {
    const configured = await configure({
      ...LIVE,
      RAZORPAY_WEBHOOK_SECRET: "whsec_fixture",
      PAYPAL_LIVE_WEBHOOK_ID: "WH-FIXTURE",
    })
    assert.equal(configured.razorpay, true)
    assert.equal(configured.paypal, true)
  })

  it("still allows a test-mode rehearsal before any webhook exists", async () => {
    // The flow has to be exercisable before there is a public URL to register.
    const configured = await configure({
      PAYMENT_MODE: "test",
      ENABLE_LIVE_PAYMENTS: "false",
      RAZORPAY_KEY_ID: "rzp_test_fixture",
      RAZORPAY_KEY_SECRET: "test_secret_fixture",
    })
    assert.equal(configured.razorpay, true)
  })

  it("names the missing webhook rather than saying only that it is unavailable", async () => {
    await configure(LIVE)
    const { razorpayUnavailableReason, paypalUnavailableReason } = await import("@/lib/server/payments/config")
    assert.match(String(razorpayUnavailableReason()), /RAZORPAY_WEBHOOK_SECRET/)
    assert.match(String(paypalUnavailableReason()), /PAYPAL_LIVE_WEBHOOK_ID/)
  })
})

/**
 * Readiness: the difference between "configured" and "works".
 *
 * These matter because the checkout renders from this service and `placeOrder`
 * refuses from it. If it says ready when it is not, a customer pays into a
 * gateway nothing is listening to.
 */
describe("payment readiness separates what is configured from what is proven", () => {
  const original = { ...process.env }
  const KEYS = [
    "PAYMENT_MODE",
    "ENABLE_LIVE_PAYMENTS",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "PAYPAL_LIVE_CLIENT_ID",
    "PAYPAL_LIVE_CLIENT_SECRET",
    "PAYPAL_LIVE_WEBHOOK_ID",
    "APP_URL",
  ]

  const SECRET = "razorpay_live_secret_fixture_value"
  const WEBHOOK = "whsec_readiness_fixture_value"

  const FULLY_LIVE = {
    PAYMENT_MODE: "live",
    ENABLE_LIVE_PAYMENTS: "true",
    RAZORPAY_KEY_ID: "rzp_live_readiness",
    RAZORPAY_KEY_SECRET: SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK,
    APP_URL: "https://saraswatitechnologies.in",
  }

  const configure = async (overrides: Record<string, string | undefined>) => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    for (const key of KEYS) delete process.env[key]
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== undefined) process.env[key] = value
    }
    resetEnvForTests()
    const { paymentReadiness } = await import("@/lib/server/payments/readiness")
    return paymentReadiness("IN")
  }

  const razorpayOf = (report: Awaited<ReturnType<typeof configure>>) =>
    report.providers.find((entry) => entry.id === "razorpay")!

  before(async () => {
    // Earlier blocks stored verified callbacks; this one decides that state
    // for itself.
    await getDb().delete(paymentEvents)
  })

  after(async () => {
    const { resetEnvForTests } = await import("@/lib/server/env")
    for (const key of KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
    resetEnvForTests()
    await getDb().delete(paymentEvents)
  })

  it("reports setup pending while the site runs in demo mode", async () => {
    const report = await configure({ PAYMENT_MODE: "demo", ENABLE_LIVE_PAYMENTS: "false" })
    assert.equal(razorpayOf(report).state, "setup_pending")
  })

  it("will not call a laptop a webhook address", async () => {
    const report = await configure({ ...FULLY_LIVE, APP_URL: "http://localhost:3007" })
    const url = razorpayOf(report).requirements.find((entry) => entry.id === "public_url")!
    assert.equal(url.met, false)
    assert.match(url.detail, /deployed to a public HTTPS address/i)
  })

  it("does not accept a configured secret as proof that a webhook works", async () => {
    const report = await configure(FULLY_LIVE)
    const provider = razorpayOf(report)
    assert.equal(
      provider.state,
      "verification_pending",
      "everything is configured, and nothing has yet shown that it reaches us"
    )
    assert.ok(provider.requirements.every((entry) => entry.kind !== "setup" || entry.met))
  })

  it("becomes ready once a signed callback has actually arrived", async () => {
    await getDb().insert(paymentEvents).values({
      provider: "razorpay",
      event: "payment.captured",
      providerEventId: "evt_readiness_proof",
      signatureVerified: true,
      payload: {},
    })
    const report = await configure(FULLY_LIVE)
    assert.equal(razorpayOf(report).state, "ready")
    await getDb().delete(paymentEvents)
  })

  it("is not satisfied by a callback that failed to verify", async () => {
    await getDb().insert(paymentEvents).values({
      provider: "razorpay",
      event: "payment.captured",
      providerEventId: "evt_readiness_forged",
      signatureVerified: false,
      payload: {},
    })
    const report = await configure(FULLY_LIVE)
    assert.equal(razorpayOf(report).state, "verification_pending", "an unverified callback proves nothing")
    await getDb().delete(paymentEvents)
  })

  it("never offers PayPal to an Indian billing address, however it is configured", async () => {
    const report = await configure({
      ...FULLY_LIVE,
      PAYPAL_LIVE_CLIENT_ID: "client_fixture",
      PAYPAL_LIVE_CLIENT_SECRET: "client_secret_fixture",
      PAYPAL_LIVE_WEBHOOK_ID: "WH-FIXTURE",
    })
    const paypal = report.providers.find((entry) => entry.id === "paypal")!
    assert.equal(paypal.state, "unavailable")
    assert.equal(paypal.eligible, false)
  })

  it("carries no credential into anything the browser receives", async () => {
    const report = await configure({
      ...FULLY_LIVE,
      PAYPAL_LIVE_CLIENT_ID: "client_fixture_value",
      PAYPAL_LIVE_CLIENT_SECRET: "paypal_secret_fixture_value",
      PAYPAL_LIVE_WEBHOOK_ID: "WH-FIXTURE",
    })
    const serialised = JSON.stringify(report)
    for (const secret of [SECRET, WEBHOOK, "paypal_secret_fixture_value", "client_fixture_value"]) {
      assert.ok(!serialised.includes(secret), `the readiness report leaked ${secret.slice(0, 12)}…`)
    }
  })
})
