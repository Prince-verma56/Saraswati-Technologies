"use client"

import * as React from "react"
import { useCommerce } from "@/components/providers/commerce-provider"
import { usePricingMap } from "@/components/providers/pricing-provider"
import { resolveUnitPrice } from "@/lib/pricing/format"
import { findCell, resolveSelection, sellsByMatrix } from "@/lib/pricing/configuration"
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
  /**
   * True when the line is priced from the duration × users grid, so the bag
   * knows to offer the two selectors instead of the old fused chips.
   */
  isMatrix: boolean
  /** Set when the stored configuration no longer has a published price. */
  unavailable: boolean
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

      // A grid line: the price is the published cell, never a calculation.
      //
      // A line saved before the axes were separated has no stored selection —
      // only its old fused label. It is read back into a proper selection here
      // rather than being left on the superseded controls, so an existing bag
      // upgrades itself the first time it is opened.
      if (sellsByMatrix(record?.configuration)) {
        const configuration = record!.configuration
        const selection = resolveSelection(
          configuration,
          item.config ? { months: item.config.months, users: item.config.users } : undefined,
          item.variantLabel
        )
        const cell = selection ? findCell(configuration, selection.months, selection.users) : null
        const config = selection
          ? {
              months: selection.months,
              monthsLabel: configuration.durations.find((d) => d.months === selection.months)?.label ?? `${selection.months} Months`,
              users: selection.users,
              usersLabel: configuration.userTiers.find((t) => t.users === selection.users)?.label ?? `${selection.users} Users`,
            }
          : undefined
        return {
          ...item,
          config,
          unitPrice: cell?.amount ?? null,
          lineTotal: cell ? cell.amount * item.quantity : null,
          subscriptionQuote: null,
          isMatrix: true,
          unavailable: cell === null,
        }
      }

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
          isMatrix: false,
          unavailable: false,
        }
      }

      const unitPrice = resolveUnitPrice(record, item.variantLabel)
      return {
        ...item,
        unitPrice,
        lineTotal: unitPrice === null ? null : unitPrice * item.quantity,
        subscriptionQuote: null,
        isMatrix: false,
        unavailable: false,
      }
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
