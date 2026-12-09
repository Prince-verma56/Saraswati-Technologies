import { EMPTY_CONFIGURATION } from "./configuration"
import { EMPTY_SUBSCRIPTION } from "./subscription"
import type { PriceVariant, ProductPricing, ServicePricing } from "./types"

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })

/** "₹5,900" — never with decimals, because every published figure is a whole rupee amount. */
export function formatRupees(amount: number): string {
  return INR.format(amount)
}

/**
 * The tax line for an amount.
 *
 * The company's own store shows a GST line on every product page and the
 * listed price always contains it: across six pages the stated GST was exactly
 * `price − price / 1.18`. This reproduces that, so the line stays correct when
 * an administrator edits a price, instead of going stale as copied text would.
 * A record with no confirmed rate gets no line at all.
 */
export function taxAmountFor(amount: number, ratePercent: number | null, inclusive: boolean): number | null {
  if (ratePercent === null || !Number.isFinite(ratePercent) || ratePercent <= 0) return null
  const rate = ratePercent / 100
  const tax = inclusive ? amount - amount / (1 + rate) : amount * rate
  const rounded = Math.round(tax)
  return rounded > 0 ? rounded : null
}

/** The base-currency tax line. Used where the invoiced figure must be shown. */
export function taxLineFor(amount: number, ratePercent: number | null, inclusive: boolean): string | null {
  const tax = taxAmountFor(amount, ratePercent, inclusive)
  if (tax === null) return null
  return inclusive
    ? `Price incl. GST (${ratePercent}%) ${formatRupees(tax)}`
    : `Plus GST (${ratePercent}%) ${formatRupees(tax)}`
}

/**
 * What a card or detail page should render. `amount` is null when the business
 * has not published a figure, in which case `callToAction` carries the wording
 * to show instead. A period is only ever present when the source stated one.
 */
export interface PriceDisplay {
  hasAmount: boolean
  /** "From" for configurable products, otherwise null. */
  prefix: string | null
  /**
   * The canonical amount in the base currency (whole rupees). Deliberately a
   * number, not a string: the currency context formats it, so one interface
   * decides how every price on the site is rendered and nothing converts an
   * amount that has already been converted.
   */
  amountInBase: number | null
  /** "for 3 months" — already prefixed, so it can be rendered verbatim. */
  period: string | null
  label: string | null
  /** The tax component in the base currency, or null when none is published. */
  taxAmountInBase: number | null
  /** Tax wording copied verbatim from a listing, which overrides the computed line. */
  taxOverride: string | null
  /** The rate the tax line states, so the label can read "incl. GST (18%)". */
  taxRatePercent: number | null
  taxInclusive: boolean
  callToAction: string | null
}

function lowestVariant(variants: PriceVariant[]): number | null {
  const amounts = variants.map((variant) => variant.amount).filter((amount) => Number.isFinite(amount) && amount > 0)
  return amounts.length > 0 ? Math.min(...amounts) : null
}

/**
 * Today's date in ISO form. Only the server calls this: a validity date is
 * applied where the pricing record is read, never while rendering, so no
 * component ever reads the clock during a prerender.
 */
export function isoToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** True when a validity date has passed. Server-side only (see `isoToday`). */
export function isPricingExpired(validUntil: string | null, today = isoToday()): boolean {
  return Boolean(validUntil && validUntil < today)
}

/**
 * Note on `validUntil`: an expired record arrives here already withdrawn — the
 * reader that loaded it turned `showPrice` off — so this function never needs
 * to know the date.
 */
export function productPriceDisplay(pricing: ProductPricing | undefined): PriceDisplay {
  const quote = (callToAction: string): PriceDisplay => ({
    hasAmount: false,
    prefix: null,
    amountInBase: null,
    period: null,
    label: null,
    taxAmountInBase: null,
    taxOverride: null,
    taxRatePercent: null,
    taxInclusive: true,
    callToAction,
  })

  if (!pricing || !pricing.showPrice) return quote("Request a quote")
  if (pricing.mode === "quote") return quote("Request a quote")
  if (pricing.mode === "contact") return quote("Contact for pricing")

  const amount = pricing.mode === "from" ? pricing.amount ?? lowestVariant(pricing.variants) : pricing.amount
  // A mode that promises a figure but carries none must never render an empty price.
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return quote("Request a quote")

  return {
    hasAmount: true,
    prefix: pricing.mode === "from" ? "From" : null,
    amountInBase: amount,
    period: pricing.billingPeriod ? `for ${pricing.billingPeriod}` : null,
    label: pricing.label || null,
    // The tax is computed on the canonical amount and converted for display
    // like any other figure. The calculation itself is unchanged.
    taxAmountInBase: taxAmountFor(amount, pricing.taxRatePercent, pricing.taxInclusive),
    taxOverride: pricing.taxDisplayText || null,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
    callToAction: null,
  }
}

export function servicePriceDisplay(pricing: ServicePricing | undefined): PriceDisplay {
  if (!pricing) return productPriceDisplay(undefined)
  return productPriceDisplay({
    slug: "",
    mode: pricing.mode,
    amount: pricing.amount,
    currency: pricing.currency,
    label: pricing.label,
    billingPeriod: pricing.billingPeriod,
    taxDisplayText: pricing.taxDisplayText,
    taxRatePercent: pricing.taxRatePercent,
    taxInclusive: pricing.taxInclusive,
    variants: [],
    subscription: EMPTY_SUBSCRIPTION,
    configuration: EMPTY_CONFIGURATION,
    showPrice: pricing.showPrice,
    validUntil: null,
  })
}

/**
 * The authoritative unit price for one configuration of a product. Returns null
 * whenever the product has no published figure, so the cart shows "On quote"
 * rather than a number nobody has verified.
 */
export function resolveUnitPrice(pricing: ProductPricing | undefined, variantLabel?: string | null): number | null {
  if (!pricing || !pricing.showPrice) return null
  if (pricing.mode === "quote" || pricing.mode === "contact") return null
  if (variantLabel) {
    const variant = pricing.variants.find((item) => item.label === variantLabel)
    if (variant) return variant.amount
    // An unknown configuration must not silently fall back to the base price.
    if (pricing.variants.length > 0) return null
  }
  if (pricing.mode === "from") return pricing.amount ?? lowestVariant(pricing.variants)
  return pricing.amount
}
