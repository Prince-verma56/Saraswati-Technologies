import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { VERIFIED_PRODUCT_PRICING } from "@/data/catalogue/product-pricing-source"
import type { ProductPricingMap } from "@/lib/pricing/types"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { readProductPricingMap } from "@/lib/server/services/product-pricing-service"
import { CMS_CACHE_LIFE, readWithFallback } from "./read"

/**
 * Published product prices for the public site, keyed by catalogue slug.
 *
 * PostgreSQL is the source of truth; Redis and the Next.js data cache sit in
 * front of it and are both expired the moment an administrator saves a price.
 * Without a database the verified figures read from the company's own store
 * are served instead, exactly as the rest of the public content behaves.
 */
export async function getProductPricingMap(): Promise<ProductPricingMap> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.productPricing))
  cacheLife(CMS_CACHE_LIFE)
  return readWithFallback(
    "product pricing",
    { key: "pricing:products", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.productPricing], preview: false },
    readProductPricingMap,
    () => VERIFIED_PRODUCT_PRICING
  )
}
