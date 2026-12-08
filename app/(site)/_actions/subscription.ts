"use server"

import { z } from "zod"
import { couponAttemptSchema } from "@/lib/admin/validation/coupon"
import { computeSubscriptionQuote, type AppliedCoupon, type SubscriptionQuote } from "@/lib/pricing/subscription"
import { sha256 } from "@/lib/server/auth/crypto"
import { hitRateLimit } from "@/lib/server/rate-limit"
import { RATE_LIMIT_POLICIES } from "@/lib/server/rate-limit-policies"
import { getRequestMeta } from "@/lib/server/request-context"
import { COUPON_REJECTION_MESSAGES, validateCoupon } from "@/lib/server/services/coupon-service"
import { readPricingForSlugs } from "@/lib/server/services/product-pricing-service"

/**
 * Server-authoritative subscription pricing.
 *
 * The browser sends only what a customer is allowed to choose — the product,
 * the number of months, the number of users and a coupon code. Every figure in
 * the answer is computed here from the stored `product_pricing` row, so a
 * tampered or stale total in the page can never become the amount on a request.
 */

const quoteSchema = z.object({
  productSlug: z.string().trim().min(2).max(160),
  months: z.number().int().min(1).max(60),
  users: z.number().int().min(1).max(10_000),
  couponCode: z.string().trim().toUpperCase().max(40).optional(),
})

export interface SubscriptionQuoteResult {
  quote: SubscriptionQuote | null
  coupon: AppliedCoupon | null
  /** Set when a code was sent and refused; the quote is still returned without it. */
  couponError: string | null
  /** False when the product is not sold as a subscription, or has no confirmed figure. */
  available: boolean
}

const unavailable: SubscriptionQuoteResult = { quote: null, coupon: null, couponError: null, available: false }

export async function quoteSubscriptionAction(input: unknown): Promise<SubscriptionQuoteResult> {
  const parsed = quoteSchema.safeParse(input)
  if (!parsed.success) return unavailable

  const { productSlug, months, users, couponCode } = parsed.data

  let pricing
  try {
    pricing = (await readPricingForSlugs([productSlug]))[productSlug]
  } catch {
    return unavailable
  }
  if (!pricing || !pricing.showPrice) return unavailable

  const config = pricing.subscription
  if (!config?.enabled || config.unitAmount === null) return unavailable

  const withoutCoupon = computeSubscriptionQuote({
    config,
    months,
    users,
    coupon: null,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
  })
  if (!withoutCoupon) return unavailable
  if (!couponCode) return { quote: withoutCoupon, coupon: null, couponError: null, available: true }

  // Guessing codes is rate limited per address, not per code.
  const meta = await getRequestMeta()
  const limit = await hitRateLimit(`coupon:ip:${sha256(meta.ip ?? "unknown").slice(0, 32)}`, RATE_LIMIT_POLICIES.couponAttempt)
  if (!limit.allowed) {
    return { quote: withoutCoupon, coupon: null, couponError: "Too many coupon attempts. Please try again later.", available: true }
  }

  const check = await validateCoupon({
    code: couponCode,
    productSlug,
    months: withoutCoupon.months,
    subtotal: withoutCoupon.subtotal,
  })
  if (!check.ok) {
    return { quote: withoutCoupon, coupon: null, couponError: COUPON_REJECTION_MESSAGES[check.reason], available: true }
  }

  const withCoupon = computeSubscriptionQuote({
    config,
    months,
    users,
    coupon: check.coupon,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
  })
  return { quote: withCoupon ?? withoutCoupon, coupon: check.coupon, couponError: null, available: true }
}

/** Validates a code on its own, for the apply button's immediate feedback. */
export async function applyCouponAction(input: unknown): Promise<SubscriptionQuoteResult> {
  const parsed = couponAttemptSchema.safeParse(input)
  if (!parsed.success) return unavailable
  return quoteSubscriptionAction({ ...parsed.data, couponCode: parsed.data.code })
}
