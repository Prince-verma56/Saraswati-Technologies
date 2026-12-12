"use client"

import * as React from "react"
import { ALL_CATALOGUE_PRODUCTS, type CatalogueProduct } from "@/data/catalogue/products-data"

/**
 * The published product catalogue, for everything below the site layout.
 *
 * ## Why this exists
 *
 * Products are administered in PostgreSQL, but the catalogue explorer, the
 * search overlay, the home sections and the favourites list are all client
 * components, and every one of them used to `import ALL_CATALOGUE_PRODUCTS`
 * directly. That import is a *build-time constant*: a product created in the
 * admin panel could never appear in any of them, however correctly it had
 * been saved and published. The database-backed reader existed and was called
 * by nothing.
 *
 * So the layout reads the catalogue once per request — through Redis and the
 * Next.js data cache, tagged `products`, exactly as prices already are — and
 * shares it here. Publishing a product clears that tag and the next request
 * sees it, with no deployment.
 *
 * ## Why the fallback is the static dataset and not an empty list
 *
 * With no provider above it (an admin screen, a test, a storybook-style
 * render) or with no database configured, a component asking for the
 * catalogue should get the verified dataset rather than nothing. An empty
 * catalogue is indistinguishable from "everything was deleted", and it is the
 * one answer that is certainly wrong.
 */
const CatalogueContext = React.createContext<CatalogueProduct[] | null>(null)

export function CatalogueProvider({ value, children }: { value: CatalogueProduct[]; children: React.ReactNode }) {
  return <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>
}

/** Every product the public site may show, newest administration included. */
export function useCatalogue(): CatalogueProduct[] {
  return React.useContext(CatalogueContext) ?? ALL_CATALOGUE_PRODUCTS
}

/** One product by slug, or undefined when it is not published. */
export function useCatalogueProduct(slug: string): CatalogueProduct | undefined {
  const products = useCatalogue()
  return React.useMemo(() => products.find((product) => product.slug === slug), [products, slug])
}
