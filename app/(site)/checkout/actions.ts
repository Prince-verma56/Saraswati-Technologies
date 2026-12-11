"use server"

import { z } from "zod"
import type { ActionResult } from "@/lib/admin/action-result"
import type { PaymentReadinessReport } from "@/lib/payments/readiness"
import { resolveUnitPrice } from "@/lib/pricing/format"
import { findCell, sellsByMatrix } from "@/lib/pricing/configuration"
import { computeSubscriptionQuote } from "@/lib/pricing/subscription"
import { toActionResult } from "@/lib/server/errors"
import { getRequestMeta } from "@/lib/server/request-context"
import { submitRequisition } from "@/lib/server/services/enquiry-service"
import { readPricingForSlugs } from "@/lib/server/services/product-pricing-service"
import { validateCoupon } from "@/lib/server/services/coupon-service"

const linesSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().max(200),
        productSlug: z.string().max(160),
        variantLabel: z.string().max(80).optional(),
        quantity: z.number().int().min(1).max(10),
        /** The grid selection. Only the choice travels; the price does not. */
        config: z
          .object({ months: z.number().int().min(1).max(120), users: z.number().int().min(1).max(100_000) })
          .optional(),
        subscription: z
          .object({
            months: z.number().int().min(1).max(60),
            users: z.number().int().min(1).max(10_000),
            couponCode: z.string().trim().toUpperCase().max(40).optional(),
          })
          .optional(),
      })
    )
    .max(50),
})

/** Folds duplicate products in a submitted bag into a single line. */
function collapseLines<T extends { productSlug: string; quantity: number }>(lines: T[]): T[] {
  const bySlug = new Map<string, T>()
  for (const line of lines) {
    const existing = bySlug.get(line.productSlug)
    bySlug.set(
      line.productSlug,
      existing ? { ...existing, quantity: Math.min(100, existing.quantity + line.quantity) } : line
    )
  }
  return [...bySlug.values()]
}

export interface QuotedLine {
  id: string
  unitPrice: number | null
  lineTotal: number | null
  /** Set on a subscription line: what the term and coupon actually came to. */
  subscription: {
    months: number
    users: number
    subtotal: number
    durationDiscount: number
    couponCode: string | null
    couponDiscount: number
  } | null
}

export interface CartQuote {
  lines: QuotedLine[]
  total: number
  quoteCount: number
  everyLinePriced: boolean
  /**
   * Demo articles in the bag, by slug.
   *
   * A bag of these is fully priced and totals zero, which is indistinguishable
   * from an unpriced bag by figures alone. One completes as an order; the
   * other is a quotation request. This is what tells them apart.
   */
  demoSlugs: string[]
}

/**
 * Re-prices the bag on the server, straight from the pricing table.
 *
 * The browser sends only what it is allowed to choose — the product, the
 * configuration and the quantity — and never an amount. Every figure in the
 * result comes from PostgreSQL, so a tampered or stale client total cannot
 * reach the checkout summary.
 */
export async function quoteCartAction(input: unknown): Promise<CartQuote> {
  const parsed = linesSchema.safeParse(input)
  if (!parsed.success) return { lines: [], total: 0, quoteCount: 0, everyLinePriced: false, demoSlugs: [] }

  // One line per product, enforced here too. The browser already keeps a bag
  // that way, but a crafted payload must not be able to count a product twice:
  // duplicates are folded together, with their instance counts added.
  const { lines } = { lines: collapseLines(parsed.data.lines) }
  let pricing: Awaited<ReturnType<typeof readPricingForSlugs>> = {}
  try {
    pricing = await readPricingForSlugs(lines.map((line) => line.productSlug))
  } catch {
    // Without a database every line falls back to a quote rather than a guess.
  }

  const quoted = await Promise.all(
    lines.map<Promise<QuotedLine>>(async (line) => {
      const record = pricing[line.productSlug]
      const config = record?.subscription

      // A grid line is priced from the published cell for the chosen
      // combination. A combination with no cell is not sold, so the line is
      // returned unpriced rather than being given a computed figure.
      if (line.config && record?.showPrice && sellsByMatrix(record.configuration)) {
        const cell = findCell(record.configuration, line.config.months, line.config.users)
        return {
          id: line.id,
          unitPrice: cell?.amount ?? null,
          lineTotal: cell ? cell.amount * line.quantity : null,
          subscription: null,
        }
      }

      // A subscription line is priced by its own terms, never by instance count.
      if (line.subscription && record?.showPrice && config?.enabled && config.unitAmount !== null) {
        const bare = computeSubscriptionQuote({
          config,
          months: line.subscription.months,
          users: line.subscription.users,
          coupon: null,
          taxRatePercent: record.taxRatePercent,
          taxInclusive: record.taxInclusive,
        })
        if (bare) {
          const check = line.subscription.couponCode
            ? await validateCoupon({
                code: line.subscription.couponCode,
                productSlug: line.productSlug,
                months: bare.months,
                subtotal: bare.subtotal,
              })
            : null
          const final =
            check?.ok === true
              ? computeSubscriptionQuote({
                  config,
                  months: line.subscription.months,
                  users: line.subscription.users,
                  coupon: check.coupon,
                  taxRatePercent: record.taxRatePercent,
                  taxInclusive: record.taxInclusive,
                }) ?? bare
              : bare
          return {
            id: line.id,
            unitPrice: final.unitAmount,
            lineTotal: final.netAmount,
            subscription: {
              months: final.months,
              users: final.users,
              subtotal: final.subtotal,
              durationDiscount: final.durationDiscount,
              couponCode: final.couponCode,
              couponDiscount: final.couponDiscount,
            },
          }
        }
      }

      const unitPrice = resolveUnitPrice(record, line.variantLabel)
      return { id: line.id, unitPrice, lineTotal: unitPrice === null ? null : unitPrice * line.quantity, subscription: null }
    })
  )
  const quoteCount = quoted.filter((line) => line.unitPrice === null).length

  let demoSlugs: string[] = []
  try {
    const { readDemoSlugs } = await import("@/lib/server/payments/zero-value")
    demoSlugs = await readDemoSlugs(lines.map((line) => line.productSlug))
  } catch {
    // Without a database, nothing is a demo article. The bag then reads as a
    // quotation request, which is the safe way to be wrong.
  }

  return {
    lines: quoted,
    total: quoted.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0),
    quoteCount,
    everyLinePriced: quoted.length > 0 && quoteCount === 0,
    demoSlugs,
  }
}

/**
 * Sends the SAP environment request.
 *
 * The request is stored as an enquiry before this returns, so the reference
 * the customer is shown belongs to a row that exists. A failure returns an
 * error rather than a reference: the confirmation screen is never shown for a
 * request that was not saved.
 */
export async function submitRequisitionAction(input: unknown): Promise<ActionResult<{ reference: string | null }>> {
  try {
    const result = await submitRequisition(input as Parameters<typeof submitRequisition>[0], await getRequestMeta())
    return { ok: true, data: result }
  } catch (error) {
    return toActionResult(error)
  }
}

/* ────────────────────────────────────────────────────────────────────────────
 * Paying for an order.
 *
 * Three actions, and the shape of them is the security model: the browser may
 * ask for an order to be created, ask for a payment to be started, and report
 * that the customer came back. It may not state an amount, choose a mode, or
 * assert that a payment succeeded. Every one of those is decided on the server.
 * ──────────────────────────────────────────────────────────────────────────── */

/** Which payment methods this billing country may use, and why not otherwise. */
/**
 * What each gateway's state is for this billing country.
 *
 * The whole report crosses to the browser, which is safe by construction:
 * `PaymentReadinessReport` is built from types that hold labels, booleans and
 * instructions, and have nowhere to put a credential.
 *
 * The page renders from this, and `placeOrder` refuses from the same service,
 * so the browser cannot talk the server into starting a payment the server
 * considers unready — whatever state the page is in when it asks.
 */
export async function paymentReadinessAction(countryCode: unknown): Promise<PaymentReadinessReport> {
  const code = typeof countryCode === "string" ? countryCode.slice(0, 2).toUpperCase() : ""
  const { paymentReadiness } = await import("@/lib/server/payments/readiness")
  return paymentReadiness(code)
}

export interface PlacedOrderResult {
  orderNumber: string
  /** The customer's key to their own order. Not a secret the server keeps. */
  token: string
  provider: string
  clientConfig: Record<string, string | number>
  providerOrderId: string
  amountMinor: number
  currency: string
}

/**
 * Creates the order and starts the payment.
 *
 * One action rather than two so there is no window in which an order exists
 * with no payment attempt against it — the state a dashboard shows as an
 * abandoned order that nobody can explain.
 */
export async function placeOrderAction(input: unknown): Promise<ActionResult<PlacedOrderResult>> {
  try {
    const { placeOrder } = await import("@/lib/server/services/order-service")
    const { startPayment, announceNewOrder } = await import("@/lib/server/services/payment-service")

    const order = await placeOrder(input, await getRequestMeta())

    // Nothing to pay: the order is already confirmed, so it is completed here
    // and no gateway is started. The browser is told there is no provider,
    // which is what sends it straight to the confirmation page.
    if (order.zeroValue) {
      const { completeZeroValueOrder } = await import("@/lib/server/services/payment-service")
      await completeZeroValueOrder(order.id)
      return {
        ok: true,
        data: {
          orderNumber: order.orderNumber,
          token: order.accessToken,
          provider: "none",
          clientConfig: {},
          providerOrderId: "",
          amountMinor: 0,
          currency: "INR",
        },
      }
    }

    const payment = await startPayment(order.id)
    // The team hears about the order whether or not it is ever paid.
    await announceNewOrder(order.id)

    return {
      ok: true,
      data: {
        orderNumber: order.orderNumber,
        token: order.accessToken,
        provider: payment.provider,
        clientConfig: payment.clientConfig,
        providerOrderId: payment.providerOrderId,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
      },
    }
  } catch (error) {
    return toActionResult(error)
  }
}

/**
 * Reports that the customer came back from the gateway.
 *
 * This does not complete the payment; it asks the provider what happened. A
 * browser calling it with invented values gets a verification failure, not a
 * paid order.
 */
export async function completePaymentAction(input: unknown): Promise<
  ActionResult<{ status: "paid" | "pending" | "failed" | "cancelled"; message?: string }>
> {
  try {
    const parsed = z
      .object({
        token: z.string().trim().min(10).max(64),
        providerPaymentId: z.string().trim().max(64).optional(),
        signature: z.string().trim().max(160).optional(),
      })
      .parse(input)

    const { readOrderByToken } = await import("@/lib/server/services/order-service")
    const { completePayment } = await import("@/lib/server/services/payment-service")

    const found = await readOrderByToken(parsed.token)
    if (!found) return { ok: false, error: "That order could not be found." }

    const result = await completePayment({
      orderId: found.order.id,
      providerPaymentId: parsed.providerPaymentId,
      signature: parsed.signature,
    })
    return { ok: true, data: result }
  } catch (error) {
    return toActionResult(error)
  }
}
