"use client"

import * as React from "react"
import type { ProductPricing, ProductPricingMap } from "@/lib/pricing/types"

const PricingContext = React.createContext<ProductPricingMap>({})

/**
 * Published prices for the whole catalogue, loaded once per request in the site
 * layout from PostgreSQL (through Redis and the Next.js data cache) and shared
 * with every card and panel below. Nothing reads a price from a component's own
 * constants, and the cart re-checks on the server before any total is shown.
 */
export function PricingProvider({ value, children }: { value: ProductPricingMap; children: React.ReactNode }) {
  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>
}

export function useProductPricing(slug: string): ProductPricing | undefined {
  return React.useContext(PricingContext)[slug]
}

export function usePricingMap(): ProductPricingMap {
  return React.useContext(PricingContext)
}
