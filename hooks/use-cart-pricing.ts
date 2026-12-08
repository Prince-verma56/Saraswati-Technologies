"use client"

import * as React from "react"
import { useCommerce } from "@/components/providers/commerce-provider"
import { usePricingMap } from "@/components/providers/pricing-provider"
import { resolveUnitPrice } from "@/lib/pricing/format"
import { computeSubscriptionQuote, type SubscriptionQuote } from "@/lib/pricing/subscription"
import type { CartItem } from "@/types/cart"

export interface PricedCartLine extends CartItem {
  /** Null when the product publishes no figure for this configuration. */
  unitPrice: number | null
  lineTotal: number | null
  /**
   * Set on a subscription line. Computed here WITHOUT the coupon: a coupon is
   * only ever worth what the server says it is worth, and the bag must not
   * promise a reduction before it has been revalidated.
   */
  subscriptionQuote: SubscriptionQuote | null
}

export interface CartPricing {
  lines: PricedCartLine[]
  /** Sum of the lines that do carry a published figure. */
  pricedTotal: number
  /** Lines that need a quote instead of a total. */
  quoteCount: number
  everyLinePriced: boolean
}

/**
 * Prices the current bag from the published catalogue rather than from anything
 * the browser stored: a figure that changed in the admin panel is reflected on
 * the next page load, and an outdated localStorage total can never be shown.
 * The checkout re-resolves the same lines on the server before any order total.
 */
export function useCartPricing(): CartPricing {
  const { cart } = useCommerce()
  const pricing = usePricingMap()

  return React.useMemo(() => {
    const lines = cart.map<PricedCartLine>((item) => {
      const record = pricing[item.productSlug]
      const config = record?.subscription

      if (item.subscription && record?.showPrice && config?.enabled) {
        const subscriptionQuote = computeSubscriptionQuote({
          config,
          months: item.subscription.months,
          users: item.subscription.users,
          coupon: null,
          taxRatePercent: record.taxRatePercent,
          taxInclusive: record.taxInclusive,
        })
        return {
          ...item,
          unitPrice: subscriptionQuote?.unitAmount ?? null,
          lineTotal: subscriptionQuote?.netAmount ?? null,
          subscriptionQuote,
        }
      }

      const unitPrice = resolveUnitPrice(record, item.variantLabel)
      return { ...item, unitPrice, lineTotal: unitPrice === null ? null : unitPrice * item.quantity, subscriptionQuote: null }
    })
    const quoteCount = lines.filter((line) => line.unitPrice === null).length
    return {
      lines,
      pricedTotal: lines.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0),
      quoteCount,
      everyLinePriced: lines.length > 0 && quoteCount === 0,
    }
  }, [cart, pricing])
}

/** The verified configuration options published for a product, if any. */
export function useProductVariants(slug: string) {
  const pricing = usePricingMap()
  return pricing[slug]?.variants ?? []
}
