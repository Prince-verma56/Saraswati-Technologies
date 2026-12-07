import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { ALL_CATALOGUE_PRODUCTS, type CatalogueProduct } from "@/data/catalogue/products-data"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { readPublishedProducts, type PublicProduct } from "@/lib/server/services/product-service"
import { CMS_CACHE_LIFE, isPreview, readWithFallback } from "./read"

/**
 * The public catalogue.
 *
 * Products are administered in PostgreSQL, and this is where the public site
 * reads them. The verified dataset in `data/catalogue/products-data.ts` stays
 * as the fallback for a build or a deployment with no database configured —
 * the same arrangement page content and pricing already use, so the site never
 * renders an empty catalogue because a database blinked.
 *
 * Publishing a product clears the `products` tag in both cache layers, so the
 * change is visible on the next request without a deploy.
 */

/** The catalogue shape the existing cards and explorer already consume. */
function toCatalogueProduct(product: PublicProduct): CatalogueProduct {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    shortDescription: product.shortDescription,
    deployment: product.deployment as CatalogueProduct["deployment"],
    category: product.category as CatalogueProduct["category"],
    image: product.primaryImage || null,
    visualUrl: product.primaryImage || null,
    featured: product.featured,
    sourceAppearance: "",
  }
}

async function loadCatalogue(): Promise<CatalogueProduct[]> {
  const products = await readPublishedProducts()
  // An empty table means the catalogue has not been promoted yet (the seed does
  // it). Falling back keeps the site showing the verified products until then.
  if (products.length === 0) return ALL_CATALOGUE_PRODUCTS
  return products.map(toCatalogueProduct)
}

/**
 * Every product the catalogue may show. Cached in the Next data cache and in
 * Redis, both tagged `products`.
 */
export async function readCatalogueProducts(): Promise<CatalogueProduct[]> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.products))
  cacheLife(CMS_CACHE_LIFE)

  return readWithFallback<CatalogueProduct[]>(
    "catalogue",
    { key: "products:catalogue", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.products], preview: await isPreview() },
    loadCatalogue,
    () => ALL_CATALOGUE_PRODUCTS
  )
}

/**
 * One product's full detail for its page. Returns null when the slug is not a
 * published product, so the route can render a 404 rather than a blank page.
 */
export async function readCatalogueProduct(slug: string): Promise<PublicProduct | null> {
  const products = await readPublishedProductsDetailed()
  return products.find((product) => product.slug === slug) ?? null
}

async function readPublishedProductsDetailed(): Promise<PublicProduct[]> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.products))
  cacheLife(CMS_CACHE_LIFE)

  return readWithFallback<PublicProduct[]>(
    "catalogue-detail",
    { key: "products:detail", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.products], preview: await isPreview() },
    readPublishedProducts,
    () => []
  )
}
