/**
 * Clears the published-content caches (`npm run cache:invalidate`).
 *
 * Admin saves invalidate their own tags, but a migration that edits published
 * data writes straight to PostgreSQL and the caches in front of it keep serving
 * the previous version until their TTL expires. Run this after any such
 * migration so the public site picks the change up immediately.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { CACHE_TAGS, invalidateCacheTags } = await import("@/lib/server/cache")
  const { closeRedis } = await import("@/lib/server/redis")

  const tags = [
    CACHE_TAGS.settings,
    CACHE_TAGS.productPricing,
    CACHE_TAGS.services,
    CACHE_TAGS.caseStudies,
    CACHE_TAGS.jobs,
    CACHE_TAGS.seo,
    CACHE_TAGS.media,
    ...["home", "about", "services", "contact", "products", "solutions", "reviews"].map((page) => CACHE_TAGS.page(page)),
  ]

  await invalidateCacheTags(tags)
  console.log(`Cleared ${tags.length} cache tags. The Next.js data cache expires on its own TTL, or on the next deploy.`)
  await closeRedis()
}

main().catch((error) => {
  console.error("Cache invalidation failed:", error)
  process.exit(1)
})
