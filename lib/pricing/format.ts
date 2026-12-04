import type { PriceVariant, ProductPricing, ServicePricing } from "./types"

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })

/** "₹5,900" — never with decimals, because every published figure is a whole rupee amount. */
export function formatRupees(amount: number): string {
  return INR.format(amount)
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
  amount: string | null
  /** "for 3 months" — already prefixed, so it can be rendered verbatim. */
  period: string | null
  label: string | null
  tax: string | null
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
    amount: null,
    period: null,
    label: null,
    tax: null,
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
    amount: formatRupees(amount),
    period: pricing.billingPeriod ? `for ${pricing.billingPeriod}` : null,
    label: pricing.label || null,
    tax: pricing.taxDisplayText || null,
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
    variants: [],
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
