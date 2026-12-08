/**
 * Subscription pricing: duration × authorized users.
 *
 * Client-safe (no database, no Node imports) so the configurator can show a
 * live total while the browser types, and the server can recompute exactly the
 * same figure from the stored record before anything is saved. The browser's
 * number is never trusted — `quoteSubscriptionAction` runs this same function
 * against the database row and returns its own result.
 *
 * Amounts are whole Indian rupees throughout, matching the rest of the pricing
 * domain. `unitAmount` is the administrator-configured price for ONE authorized
 * user for ONE month; nothing here invents a figure when that is null.
 */

/** One offered contract length and the discount the business attaches to it. */
export interface SubscriptionTerm {
  months: number
  /** Whole percent off the undiscounted subtotal. 0 means no discount. */
  discountPercent: number
  /** Off keeps the term stored but hides it from customers. */
  published: boolean
}

export interface SubscriptionConfig {
  /** Off: the product uses the ordinary purchase panel. */
  enabled: boolean
  /** Price of one authorized user for one month. Null until an administrator sets it. */
  unitAmount: number | null
  /** Wording for what one unit is, e.g. "authorized user". */
  unitLabel: string
  minUsers: number
  maxUsers: number
  defaultUsers: number
  terms: SubscriptionTerm[]
  /**
   * Customer-facing sentence that distinguishes this commercial package from
   * the vendor's own published contract terms. Shown verbatim.
   */
  note: string
}

export const DEFAULT_SUBSCRIPTION_TERMS: SubscriptionTerm[] = [
  { months: 1, discountPercent: 0, published: true },
  { months: 3, discountPercent: 5, published: true },
  { months: 6, discountPercent: 10, published: true },
]

export const EMPTY_SUBSCRIPTION: SubscriptionConfig = {
  enabled: false,
  unitAmount: null,
  unitLabel: "authorized user",
  minUsers: 1,
  maxUsers: 100,
  defaultUsers: 1,
  terms: DEFAULT_SUBSCRIPTION_TERMS,
  note: "",
}

/** Only the terms a customer may actually choose. */
export function publishedTerms(config: SubscriptionConfig): SubscriptionTerm[] {
  return config.terms.filter((term) => term.published && term.months > 0).sort((a, b) => a.months - b.months)
}

export function termFor(config: SubscriptionConfig, months: number): SubscriptionTerm | null {
  return publishedTerms(config).find((term) => term.months === months) ?? null
}

/** A coupon as the public site is allowed to see it: no usage counts, no notes. */
export interface AppliedCoupon {
  code: string
  /** Percent off, or a flat rupee amount. */
  discountType: "percent" | "fixed"
  discountValue: number
  /** True when the business allows it on top of the duration discount. */
  stackable: boolean
  /** Short line shown under the applied chip. */
  description: string
}

export interface SubscriptionQuote {
  months: number
  users: number
  unitAmount: number
  /** unitAmount × users × months, before any discount. */
  subtotal: number
  durationDiscountPercent: number
  durationDiscount: number
  couponCode: string | null
  couponDiscount: number
  /**
   * True when a non-stackable coupon beat the duration discount and replaced
   * it, so the summary can say which one was applied rather than implying both.
   */
  couponReplacedDuration: boolean
  discountTotal: number
  /** subtotal − discountTotal. */
  netAmount: number
  taxRatePercent: number | null
  taxInclusive: boolean
  /** The tax component of `netAmount`, or null where no rate is published. */
  taxAmount: number | null
  /** What the customer owes: `netAmount`, plus tax where tax is exclusive. */
  total: number
}

function clampUsers(config: SubscriptionConfig, users: number): number {
  if (!Number.isFinite(users)) return config.minUsers
  return Math.min(config.maxUsers, Math.max(config.minUsers, Math.round(users)))
}

function percentOf(amount: number, percent: number): number {
  if (percent <= 0) return 0
  return Math.round((amount * percent) / 100)
}

/**
 * The authoritative calculation.
 *
 * Duration discount and coupon never stack unless the administrator marked the
 * coupon stackable. When they do not stack the larger of the two is applied —
 * the customer is never worse off for holding a coupon — and
 * `couponReplacedDuration` records which one won so the summary can say so.
 */
export function computeSubscriptionQuote(input: {
  config: SubscriptionConfig
  months: number
  users: number
  coupon?: AppliedCoupon | null
  taxRatePercent: number | null
  taxInclusive: boolean
}): SubscriptionQuote | null {
  const { config, coupon = null } = input
  if (!config.enabled || config.unitAmount === null || config.unitAmount <= 0) return null

  const term = termFor(config, input.months) ?? publishedTerms(config)[0]
  if (!term) return null

  const users = clampUsers(config, input.users)
  const unitAmount = config.unitAmount
  const subtotal = unitAmount * users * term.months

  const durationCandidate = percentOf(subtotal, term.discountPercent)
  const couponCandidate = coupon
    ? coupon.discountType === "percent"
      ? percentOf(subtotal, coupon.discountValue)
      : Math.min(coupon.discountValue, subtotal)
    : 0

  let durationDiscount = durationCandidate
  let couponDiscount = couponCandidate
  let couponReplacedDuration = false

  if (coupon && !coupon.stackable) {
    if (couponCandidate >= durationCandidate) {
      durationDiscount = 0
      couponReplacedDuration = durationCandidate > 0
    } else {
      couponDiscount = 0
    }
  }

  // Together they can never exceed the subtotal.
  const discountTotal = Math.min(subtotal, durationDiscount + couponDiscount)
  if (durationDiscount + couponDiscount > subtotal) {
    durationDiscount = Math.min(durationDiscount, subtotal)
    couponDiscount = subtotal - durationDiscount
  }
  const netAmount = subtotal - discountTotal

  const rate = input.taxRatePercent
  const taxAmount =
    rate === null || !Number.isFinite(rate) || rate <= 0
      ? null
      : Math.round(input.taxInclusive ? netAmount - netAmount / (1 + rate / 100) : (netAmount * rate) / 100)

  return {
    months: term.months,
    users,
    unitAmount,
    subtotal,
    durationDiscountPercent: durationDiscount > 0 ? term.discountPercent : 0,
    durationDiscount,
    couponCode: couponDiscount > 0 && coupon ? coupon.code : null,
    couponDiscount,
    couponReplacedDuration,
    discountTotal,
    netAmount,
    taxRatePercent: rate,
    taxInclusive: input.taxInclusive,
    taxAmount,
    total: taxAmount !== null && !input.taxInclusive ? netAmount + taxAmount : netAmount,
  }
}

export const monthsLabel = (months: number) => `${months} ${months === 1 ? "month" : "months"}`
