import "server-only"
import { randomBytes } from "node:crypto"
import { desc, eq } from "drizzle-orm"
import { countryByCode, hasSubdivisions, subdivisionByCode } from "@/data/geography/countries"
import { orderNumberFor, placeOrderSchema, type PlaceOrderData } from "@/lib/admin/validation/checkout"
import { isProviderAllowed } from "@/lib/payments/eligibility"
import { pendingHeadline, pendingRequirements } from "@/lib/payments/readiness"
import { PROVIDER_PRESENTATION, type PaymentProviderId } from "@/lib/payments/types"
import { recordAudit } from "../audit"
import { getDb, type Executor } from "../db/client"
import { orderEvents, orderItems, orders, payments } from "../db/schema"
import { getEnv, orderRecordMode, usesRealGateway } from "../env"
import { ActionError } from "../errors"
import { configuredProviders, paypalCurrency } from "../payments/config"
import { convertFromBase } from "../payments/money"
import { assertProviderReady } from "../payments/readiness"
import { computeTax, sellerStateCode } from "../payments/tax"
import { classifyTotal, mayPurchaseDemoProduct } from "../payments/zero-value"
import { hitRateLimit } from "../rate-limit"
import { RATE_LIMIT_POLICIES } from "../rate-limit-policies"
import type { RequestMeta } from "../request-context"
import { sha256 } from "../auth/crypto"
import { priceCart, type PricedCart } from "./cart-pricing"
import { recordCouponRedemption } from "./coupon-service"
import { readPublicCurrencyCatalogue } from "./currency-service"
import { readBusinessIdentity, readCommerceSettings } from "./settings-service"

/**
 * Placing an order.
 *
 * The order row exists before any gateway is told anything. That ordering is
 * the whole design: a provider order that we have no record of is money we
 * cannot trace to a customer, and it is the state every payment integration
 * eventually produces if the provider is called first.
 *
 * Everything the customer owes is computed here from the published tables. The
 * browser contributes choices, never figures.
 */

export interface PlacedOrder {
  id: string
  orderNumber: string
  accessToken: string
  mode: "demo" | "live"
  /** True when nothing was payable and no gateway was involved. */
  zeroValue: boolean
  /** "none" when nothing was payable. */
  provider: PaymentProviderId | "none"
  totalAmount: number
  paymentCurrency: string
  paymentAmountMinor: number
}

function accessToken(): string {
  return randomBytes(24).toString("base64url")
}

/**
 * Resolves and re-checks the billing location.
 *
 * The country must exist and, where we hold a subdivision list, the region
 * must be one of them — the place of supply decides the tax treatment, so it
 * cannot be free text the browser chose.
 */
function resolveLocation(data: PlaceOrderData) {
  const country = countryByCode(data.countryCode)
  if (!country) throw new ActionError("invalid", "Please choose your country.", { country: ["Choose a country from the list."] })

  let stateName = data.state
  let stateCode = data.stateCode
  if (hasSubdivisions(country.code)) {
    const subdivision = subdivisionByCode(country.code, data.stateCode)
    if (!subdivision) {
      throw new ActionError("invalid", "Please choose your state or region.", {
        state: [`Choose a state or region in ${country.name}.`],
      })
    }
    stateName = subdivision.name
    stateCode = subdivision.code
  }
  return { country, stateName, stateCode }
}

/**
 * What the chosen provider will actually be asked to charge.
 *
 * Razorpay takes the rupee total unchanged. PayPal cannot settle rupees for an
 * India-based merchant, so the total is converted at a published,
 * owner-verified rate — and if no such rate exists, the order is refused
 * rather than charged at a number nobody approved.
 */
async function resolveCharge(provider: PaymentProviderId, totalInRupees: number) {
  if (provider !== "paypal") {
    return {
      currency: "INR",
      amountMinor: Math.round(totalInRupees * 100),
      rate: null as number | null,
      provenance: "",
      effectiveAt: null as Date | null,
    }
  }

  const target = paypalCurrency()
  const catalogue = await readPublicCurrencyCatalogue()
  const conversion = convertFromBase(totalInRupees, target, catalogue)
  if (!conversion.ok) {
    throw new ActionError("invalid", conversion.message)
  }
  return {
    currency: conversion.currency,
    amountMinor: conversion.amountMinor,
    rate: conversion.rate,
    provenance: conversion.provenance,
    effectiveAt: new Date(conversion.effectiveAt),
  }
}

export interface PlaceOrderOptions {
  /**
   * Lets an order that has something to pay use the simulated provider.
   *
   * Off unless a caller asks for it, and the server action a browser reaches
   * never does — so a customer cannot be given a rehearsal in place of a
   * payment, however the request is crafted. Scripts and tests opt in, which
   * is what keeps the whole post-capture path exercisable without a gateway.
   */
  allowSimulatedPayment?: boolean
}

export async function placeOrder(
  input: unknown,
  request: RequestMeta,
  options: PlaceOrderOptions = {}
): Promise<PlacedOrder> {
  const data = placeOrderSchema.parse(input)
  if (data.website) throw new ActionError("invalid", "This request could not be accepted.")

  const limit = await hitRateLimit(
    `checkout:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`,
    RATE_LIMIT_POLICIES.publicEnquiry
  )
  if (!limit.allowed) {
    throw new ActionError("rate_limited", "Too many attempts in a short time. Please wait a moment and try again.")
  }

  const { country, stateName, stateCode } = resolveLocation(data)

  // The provider is re-checked here against the billing country. The checkout
  // only offered eligible ones, but the server decides.
  // A test-mode order goes through a real gateway but takes no money, so it is
  // recorded as a rehearsal: anything else would put a sandbox transaction
  // into the statutory invoice series.
  const mode = orderRecordMode()

  // ── Price it, from the tables, ignoring anything the browser thinks.
  const priced = await priceCart(data.lines)
  if (priced.lines.length === 0) throw new ActionError("invalid", "Your bag is empty.")
  if (priced.quoteOnlyCount > 0) {
    throw new ActionError(
      "invalid",
      "Some systems in your bag have no published price and need a quotation. Please send the request instead of paying now."
    )
  }

  // A demo article is behind an allowlist wherever it appears, priced or not.
  if (priced.demoSlugs.length > 0) {
    const decision = mayPurchaseDemoProduct(data.email)
    if (!decision.allowed) throw new ActionError("forbidden", decision.reason ?? "This product is not available.")
  }

  // ── Tax treatment, from the verified GSTIN and the place of supply.
  const [identity, commerce] = await Promise.all([
    readBusinessIdentity().catch(() => null),
    readCommerceSettings(),
  ])
  const tax = computeTax({
    netAmount: priced.net,
    inclusiveTaxAmount: priced.tax,
    ratePercent: priced.uniformTaxRatePercent,
    buyerCountryCode: country.code,
    buyerStateCode: stateCode,
    sellerGstin: identity?.gstin ?? null,
    settings: commerce,
  })
  if (!tax.ok) throw new ActionError("invalid", tax.message)

  // A zero-rated export takes the tax out of the price, so the total changes.
  const total = tax.treatment === "export" && tax.taxAmount === 0 ? tax.taxableAmount : priced.total

  // What the total *means* is decided here, before a provider is chosen —
  // because for a zero total the answer is that there is no provider.
  const amount = classifyTotal(total)
  if (!amount.ok) throw new ActionError("invalid", amount.reason ?? "This order total is not valid.")
  const zeroValue = amount.zeroValue

  // The gateway is only consulted when there is something to charge. A zero
  // total never reaches Razorpay or PayPal, which is the point: neither will
  // accept one, and a customer should not watch a payment fail for an order
  // that was never going to cost them anything.
  if (!zeroValue) {
    if (data.provider === "demo") {
      // A simulated payment produces an order that says it was paid when
      // nothing was. That is a rehearsal, and a customer must never be handed
      // one for something they owe money for.
      if (!options.allowSimulatedPayment) {
        throw new ActionError("invalid", "Simulated payment cannot be used for an order that has to be paid for.", {
          provider: ["Choose a real payment method."],
        })
      }
      if (!isProviderAllowed(data.provider, {
        billingCountryCode: country.code,
        configured: configuredProviders(),
        demoMode: !usesRealGateway(),
      })) {
        throw new ActionError("invalid", "That payment method is not available for this billing address.", {
          provider: ["Choose one of the available payment methods."],
        })
      }
    } else {
      // Eligibility and readiness in one question, answered by the same
      // service the checkout rendered its cards from. The page cannot offer
      // what this refuses, and this refuses before any gateway is contacted.
      const readiness = await assertProviderReady(data.provider, country.code)
      if (readiness.state !== "ready") {
        throw new ActionError(
          "invalid",
          pendingHeadline(readiness, PROVIDER_PRESENTATION[data.provider].name),
          { provider: pendingRequirements(readiness).map((requirement) => requirement.label) }
        )
      }
    }
  }

  const charge = zeroValue
    ? { currency: "INR", amountMinor: 0, rate: null as number | null, provenance: "", effectiveAt: null as Date | null }
    : await resolveCharge(data.provider, total)

  const snapshot = buildSnapshot({ priced, tax, charge, total, sellerState: sellerStateCode(identity?.gstin ?? null) })

  const placed = await getDb().transaction(async (tx) => {
    const [row] = await tx
      .insert(orders)
      .values({
        // Replaced immediately below: the serial is generated by the insert.
        orderNumber: `pending-${randomBytes(8).toString("hex")}`,
        mode,
        // Nothing is owed, so there is nothing to wait for: the order is
        // confirmed outright rather than parked in a payment queue that no
        // provider will ever resolve.
        status: zeroValue ? "confirmed" : "pending_payment",
        customerName: data.fullName,
        customerEmail: data.email,
        customerPhone: data.phone,
        company: data.company,
        gstin: data.gstin,
        billingAddress: data.addressLine,
        billingCity: data.city,
        billingPostalCode: data.postalCode,
        billingCountry: country.name,
        billingCountryCode: country.code,
        billingState: stateName,
        billingStateCode: stateCode,
        currency: "INR",
        subtotalAmount: priced.subtotal,
        discountAmount: priced.discount,
        taxableAmount: tax.taxableAmount,
        taxAmount: tax.taxAmount,
        totalAmount: total,
        taxTreatment: tax.treatment,
        taxRatePercent: tax.ratePercent,
        couponCode: priced.couponCodes[0] ?? "",
        zeroValue,
        paymentCurrency: charge.currency,
        paymentAmountMinor: charge.amountMinor,
        exchangeRate: charge.rate === null ? null : String(charge.rate),
        exchangeRateProvenance: charge.provenance,
        exchangeRateEffectiveAt: charge.effectiveAt,
        pricingSnapshot: snapshot,
        // Empty for a zero-value order: no gateway was involved, and a
        // database constraint refuses the combination anyway.
        paymentProvider: zeroValue ? "" : data.provider,
        accessToken: accessToken(),
        placedAt: new Date(),
      })
      .returning({ id: orders.id, serial: orders.serial, accessToken: orders.accessToken })

    const orderNumber = orderNumberFor(row.serial, mode)
    await tx.update(orders).set({ orderNumber }).where(eq(orders.id, row.id))

    await tx.insert(orderItems).values(
      priced.lines.map((line, position) => ({
        orderId: row.id,
        position,
        productSlug: line.productSlug,
        productTitle: line.productTitle,
        deployment: line.deployment,
        durationMonths: line.durationMonths,
        durationLabel: line.durationLabel,
        userCount: line.userCount,
        userLabel: line.userLabel,
        instanceQuantity: line.instanceQuantity,
        unitAmount: line.unitAmount,
        lineSubtotal: line.lineSubtotal,
        lineDiscount: line.lineDiscount,
        configuration: { ...line.configuration, image: line.image, category: line.category },
      }))
    )

    await tx.insert(orderEvents).values({
      orderId: row.id,
      fromStatus: null,
      toStatus: zeroValue ? "confirmed" : "pending_payment",
      note: zeroValue
        ? "Zero-value order confirmed. No payment was required and no payment provider was contacted."
        : `Order placed. ${mode === "demo" ? "Simulated: no money will move." : "Awaiting payment."}`,
      changedByName: "Website checkout",
    })

    // Counted inside the transaction, so two orders cannot pass one limit.
    for (const code of priced.couponCodes) await recordCouponRedemption(tx, code)

    await recordAudit(tx, {
      actor: null,
      action: "order.placed",
      entityType: "order",
      entityId: row.id,
      // Figures and counts only: the audit trail carries no customer detail.
      summary: `Placed ${orderNumber} (${mode}${zeroValue ? ", zero-value" : ""}) for ${priced.lines.length} system(s)`,
      metadata: {
        mode,
        zeroValue,
        provider: zeroValue ? null : data.provider,
        total,
        paymentCurrency: charge.currency,
        taxTreatment: tax.treatment,
        countryCode: country.code,
      },
      request: { ip: null, userAgent: null },
    })

    return {
      id: row.id,
      orderNumber,
      accessToken: row.accessToken,
      mode,
      zeroValue,
      provider: zeroValue ? ("none" as const) : data.provider,
      totalAmount: total,
      paymentCurrency: charge.currency,
      paymentAmountMinor: charge.amountMinor,
    }
  })

  return placed
}

function buildSnapshot(input: {
  priced: PricedCart
  tax: Extract<ReturnType<typeof computeTax>, { ok: true }>
  charge: { currency: string; amountMinor: number; rate: number | null; provenance: string; effectiveAt: Date | null }
  total: number
  sellerState: string
}): Record<string, unknown> {
  return {
    version: 1,
    pricedAt: new Date().toISOString(),
    lines: input.priced.lines.map((line) => ({
      productSlug: line.productSlug,
      productTitle: line.productTitle,
      durationLabel: line.durationLabel,
      userLabel: line.userLabel,
      instances: line.instanceQuantity,
      unitAmount: line.unitAmount,
      lineSubtotal: line.lineSubtotal,
      lineDiscount: line.lineDiscount,
      lineNet: line.lineNet,
      lineTax: line.lineTax,
      taxRatePercent: line.taxRatePercent,
      taxInclusive: line.taxInclusive,
      couponCode: line.couponCode,
      configuration: line.configuration,
    })),
    totals: {
      subtotal: input.priced.subtotal,
      discount: input.priced.discount,
      net: input.priced.net,
      taxableAmount: input.tax.taxableAmount,
      taxAmount: input.tax.taxAmount,
      total: input.total,
    },
    tax: {
      treatment: input.tax.treatment,
      ratePercent: input.tax.ratePercent,
      lines: input.tax.lines,
      sellerStateCode: input.sellerState,
      lutReference: input.tax.lutReference ?? null,
    },
    charge: {
      currency: input.charge.currency,
      amountMinor: input.charge.amountMinor,
      exchangeRate: input.charge.rate,
      provenance: input.charge.provenance,
      effectiveAt: input.charge.effectiveAt?.toISOString() ?? null,
    },
  }
}

/** The order behind an access token, with its lines. Guest-safe: the token is the key. */
export async function readOrderByToken(token: string, executor: Executor = getDb()) {
  if (!token.trim()) return null
  const [order] = await executor.select().from(orders).where(eq(orders.accessToken, token)).limit(1)
  if (!order) return null
  const items = await executor.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(orderItems.position)
  const [payment] = await executor
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.createdAt))
    .limit(1)
  return { order, items, payment: payment ?? null }
}

/** The public origin links are built from. */
export function appUrl(): string {
  return getEnv().APP_URL ?? "https://saraswatitechnologies.in"
}
