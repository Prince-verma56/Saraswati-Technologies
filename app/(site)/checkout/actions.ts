"use server"

import { z } from "zod"
import type { ActionResult } from "@/lib/admin/action-result"
import { resolveUnitPrice } from "@/lib/pricing/format"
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
  if (!parsed.success) return { lines: [], total: 0, quoteCount: 0, everyLinePriced: false }

  const { lines } = parsed.data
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

  return {
    lines: quoted,
    total: quoted.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0),
    quoteCount,
    everyLinePriced: quoted.length > 0 && quoteCount === 0,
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
