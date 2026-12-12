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

/**
 * The detail shape, from a verified static entry.
 *
 * Used only when there is no database to ask. The fields a static entry has
 * no answer for are left empty rather than invented, and every consumer below
 * already renders them conditionally.
 */
function fromCatalogueProduct(product: CatalogueProduct): PublicProduct {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    subtitle: "",
    shortDescription: product.shortDescription,
    fullDescription: "",
    category: product.category,
    deployment: product.deployment,
    primaryImage: product.image ?? product.visualUrl ?? "",
    gallery: [],
    features: [],
    specifications: {},
    requirements: [],
    badge: "none",
    featured: product.featured,
    fulfilmentStatus: "available",
    deliveryEstimate: "",
    sku: null,
    relatedSlugs: [],
    seoTitle: "",
    seoDescription: "",
    seoImage: "",
    seoNoIndex: false,
    canonicalPath: "",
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
 * published product, so the route can render a real 404.
 *
 * ## Why this falls back to the static entry
 *
 * Returning null on a database failure would turn a transient outage into a
 * 404 for every product on the site — and a 404 is a durable answer: search
 * engines act on it, and visitors do not come back to check. Falling back to
 * the verified entry means an outage costs the richer detail fields, not the
 * page. A slug that exists in neither place is genuinely missing, and only
 * then does this return null.
 */
export async function readCatalogueProduct(slug: string): Promise<PublicProduct | null> {
  const products = await readPublishedProductsDetailed()
  const live = products.find((product) => product.slug === slug)
  if (live) return live
  // Only consult the static dataset when the database answered with nothing
  // at all; a populated catalogue that does not contain this slug means the
  // product is genuinely unpublished.
  if (products.length > 0) return null
  const fallback = ALL_CATALOGUE_PRODUCTS.find((product) => product.slug === slug)
  return fallback ? fromCatalogueProduct(fallback) : null
}

/**
 * Other products worth showing beside this one.
 *
 * The administrator's own `relatedSlugs` win where they are set, because a
 * person chose them. Otherwise it falls back to the same category or
 * deployment, which is what the static repository did.
 */
export async function readCatalogueRelated(product: PublicProduct, limit = 8): Promise<CatalogueProduct[]> {
  const catalogue = await readCatalogueProducts()
  const others = catalogue.filter((entry) => entry.slug !== product.slug)

  const chosen = product.relatedSlugs
    .map((slug) => others.find((entry) => entry.slug === slug))
    .filter((entry): entry is CatalogueProduct => Boolean(entry))
  if (chosen.length >= limit) return chosen.slice(0, limit)

  const rest = others.filter(
    (entry) =>
      !chosen.some((picked) => picked.slug === entry.slug) &&
      (entry.category === product.category || entry.deployment === product.deployment)
  )
  return [...chosen, ...rest].slice(0, limit)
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

/** The catalogue shape for a detail record, so a page can reuse the card components. */
export function detailToCatalogueProduct(product: PublicProduct): CatalogueProduct {
  return toCatalogueProduct(product)
}
