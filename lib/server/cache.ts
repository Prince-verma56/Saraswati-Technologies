import "server-only"
import { withRedis } from "./redis"

/**
 * Cache-aside helpers for PUBLISHED public data only. Draft content, admin
 * responses, enquiries and account data must never pass through here.
 *
 * Each entry is registered under one or more tags (a Redis set of keys), so a
 * publish invalidates exactly the entries that depend on the changed content.
 * Every operation degrades to the loader / a no-op when Redis is unavailable.
 */
export const CACHE_TTL = {
  /** Published page sections, services, case studies, jobs, SEO. */
  content: 15 * 60,
  /** Company contact settings and system switches. */
  settings: 30 * 60,
  /** Media asset lookups (URLs, alt text, dimensions). */
  media: 60 * 60,
} as const

const VERSION = "v1"
const valueKey = (key: string) => `cache:${VERSION}:${key}`
const tagKey = (tag: string) => `cache-tag:${VERSION}:${tag}`

/** Tag names shared by readers and the invalidation calls in admin actions. */
export const CACHE_TAGS = {
  settings: "settings",
  page: (key: string) => `page:${key}`,
  services: "services",
  products: "products",
  productPricing: "product-pricing",
  currency: "currency",
  caseStudies: "case-studies",
  jobs: "jobs",
  seo: "seo",
  media: "media",
} as const

export async function cacheAside<T>(
  key: string,
  options: { ttlSeconds: number; tags: string[] },
  loader: () => Promise<T>
): Promise<T> {
  const cached = await withRedis((redis) => redis.get(valueKey(key)))
  if (cached !== null) {
    try {
      return JSON.parse(cached) as T
    } catch {
      // Corrupt entry: fall through and overwrite it.
    }
  }

  const value = await loader()
  if (value !== undefined) {
    await withRedis(async (redis) => {
      const pipeline = redis.multi().set(valueKey(key), JSON.stringify(value), "EX", options.ttlSeconds)
      for (const tag of options.tags) {
        pipeline.sadd(tagKey(tag), valueKey(key)).expire(tagKey(tag), options.ttlSeconds * 2)
      }
      await pipeline.exec()
    })
  }
  return value
}

/**
 * Deletes every cached entry under the given tags. Called after the database
 * transaction commits, so the next public request reads the new version.
 */
export async function invalidateCacheTags(tags: string[]): Promise<void> {
  if (tags.length === 0) return
  await withRedis(async (redis) => {
    for (const tag of tags) {
      // Keys in the set are stored without the client prefix; ioredis adds it on DEL.
      const keys = await redis.smembers(tagKey(tag))
      const prefix = redis.options.keyPrefix ?? ""
      const unprefixed = keys.map((key) => (prefix && key.startsWith(prefix) ? key.slice(prefix.length) : key))
      if (unprefixed.length > 0) await redis.del(...unprefixed)
      await redis.del(tagKey(tag))
    }
  })
}
