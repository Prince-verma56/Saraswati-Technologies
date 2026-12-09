/**
 * Pricing domain shared by the public site, the admin editors and the server.
 * Client-safe: no database or Node imports.
 *
 * Amounts are whole Indian rupees (every published figure on the company's own
 * store is a whole rupee amount). `billingPeriod` is only ever set when the
 * source listing states one — an empty string means the published amount has
 * no stated duration and must never be rendered as "/month".
 */

import { EMPTY_CONFIGURATION, type ProductConfiguration } from "./configuration"
import { EMPTY_SUBSCRIPTION, type SubscriptionConfig } from "./subscription"

export const PRICING_MODES = ["fixed", "from", "quote", "contact"] as const
export type PricingMode = (typeof PRICING_MODES)[number]

export const PRICING_MODE_LABELS: Record<PricingMode, string> = {
  fixed: "Fixed price",
  from: "Starting from",
  quote: "Request a quote",
  contact: "Contact for pricing",
}

export const PRICING_MODE_HELP: Record<PricingMode, string> = {
  fixed: "One published amount, exactly as listed by the business.",
  from: "Lowest of several verified configuration prices. Requires at least one variant.",
  quote: "No published price — the card and detail page invite an enquiry.",
  contact: "No published price — the visitor is asked to contact the team.",
}

/** One verified configuration option of a product (duration, users, server type). */
export interface PriceVariant {
  /** Exactly as the source listing words it, e.g. "3 Month · 1 User". */
  label: string
  amount: number
  /** Optional qualifier shown under the option, e.g. "Dedicated server". */
  note?: string
}

/** Commercial information for one catalogue product. */
export interface ProductPricing {
  slug: string
  mode: PricingMode
  /** Whole rupees. Null for quote/contact. */
  amount: number | null
  currency: "INR"
  /** Caption above the amount, e.g. "Listed price". */
  label: string
  /** Only set when the source states a duration, e.g. "3 months". Never inferred. */
  billingPeriod: string
  /**
   * Verbatim tax line. Set this only to override the computed one with wording
   * copied from a source listing.
   */
  taxDisplayText: string
  /**
   * GST rate as a percentage, or null where the business has not confirmed one.
   * Verified at 18% across six product pages on the company's own store, with
   * the listed price inclusive of it in every case.
   */
  taxRatePercent: number | null
  /** True when the listed amount already contains the tax. */
  taxInclusive: boolean
  variants: PriceVariant[]
  /**
   * Duration × authorized-user subscription terms, for a product sold that way.
   * Disabled on every other product, in which case nothing reads it.
   */
  subscription: SubscriptionConfig
  /**
   * Access duration × user count, as two independent axes with explicitly
   * published prices. Used when `configuration.mode` is "matrix"; otherwise the
   * product keeps its single amount or its fused variant list.
   */
  configuration: ProductConfiguration
  /** Hides the price everywhere on the public site without losing the stored value. */
  showPrice: boolean
  /** ISO date; after it passes the price is treated as unverified and hidden. */
  validUntil: string | null
}

/** Commercial information for one service. Services default to "Request a quote". */
export interface ServicePricing {
  mode: PricingMode
  amount: number | null
  currency: "INR"
  label: string
  billingPeriod: string
  taxDisplayText: string
  taxRatePercent: number | null
  taxInclusive: boolean
  /** Public sentence under the price, e.g. what the fee covers. */
  pricingDescription: string
  showPrice: boolean
}

export const EMPTY_PRODUCT_PRICING = (slug: string): ProductPricing => ({
  slug,
  mode: "quote",
  amount: null,
  currency: "INR",
  label: "",
  billingPeriod: "",
  taxDisplayText: "",
  taxRatePercent: null,
  taxInclusive: true,
  variants: [],
  subscription: EMPTY_SUBSCRIPTION,
  configuration: EMPTY_CONFIGURATION,
  showPrice: true,
  validUntil: null,
})

export const DEFAULT_SERVICE_PRICING: ServicePricing = {
  mode: "quote",
  amount: null,
  currency: "INR",
  label: "",
  billingPeriod: "",
  taxDisplayText: "",
  taxRatePercent: null,
  taxInclusive: true,
  pricingDescription: "",
  showPrice: false,
}

/** Map from product slug to its pricing, as the public site receives it. */
export type ProductPricingMap = Record<string, ProductPricing>
