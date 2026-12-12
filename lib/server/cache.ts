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
const lockKey = (key: string) => `cache-lock:${VERSION}:${key}`

/**
 * How long one loader may hold the right to refill a key, and how long another
 * request will wait for it before giving up and loading the value itself.
 *
 * The lock is a courtesy, not a mutex. Waiting forever for a peer that may
 * have crashed would turn a slow query into a hung page, so a waiter gives up
 * quickly and does the work twice rather than not at all.
 */
const LOCK_TTL_MS = 10_000
const LOCK_WAIT_MS = 2_000
const LOCK_POLL_MS = 50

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
  /** Published software packages and their categories. */
  downloads: "downloads",
  /** Published installation guides. Separate, so replacing a PDF does not
   *  invalidate the package catalogue alongside it. */
  downloadDocuments: "download-documents",
} as const

/** Reads and parses an entry, treating a corrupt one as a miss. */
async function readEntry<T>(key: string): Promise<{ hit: true; value: T } | { hit: false }> {
  const cached = await withRedis((redis) => redis.get(valueKey(key)))
  if (cached === null) return { hit: false }
  try {
    return { hit: true, value: JSON.parse(cached) as T }
  } catch {
    // Corrupt entry: treat as a miss and let the loader overwrite it.
    return { hit: false }
  }
}

async function writeEntry<T>(key: string, value: T, options: { ttlSeconds: number; tags: string[] }): Promise<void> {
  await withRedis(async (redis) => {
    const pipeline = redis.multi().set(valueKey(key), JSON.stringify(value), "EX", options.ttlSeconds)
    for (const tag of options.tags) {
      pipeline.sadd(tagKey(tag), valueKey(key)).expire(tagKey(tag), options.ttlSeconds * 2)
    }
    await pipeline.exec()
  })
}

/**
 * Reads through Redis, loading from PostgreSQL on a miss.
 *
 * ## Why a miss is not simply "run the loader"
 *
 * A popular key expiring is the worst moment to be naive about it. Every
 * request in flight misses at once and every one of them runs the same query,
 * so the database is hit hardest exactly when the cache was meant to be
 * helping — a stampede. Under load this is how a cache expiry becomes an
 * outage.
 *
 * So the first request to miss takes a short lock and refills; the others wait
 * briefly for it and then read the value it wrote. A waiter that times out
 * loads the value itself rather than failing: duplicated work is a cost, a
 * hung page is a fault.
 *
 * Every step degrades. `withRedis` resolves to `null` rather than throwing
 * when Redis is down, so with no Redis at all this is exactly the loader,
 * which is what the public pages need it to be.
 */
export async function cacheAside<T>(
  key: string,
  options: { ttlSeconds: number; tags: string[] },
  loader: () => Promise<T>
): Promise<T> {
  const first = await readEntry<T>(key)
  if (first.hit) return first.value

  // `null` here means Redis is unavailable, which is not the same as losing
  // the race: without Redis there is no stampede to protect against, and no
  // lock to be had. Both cases fall through to loading, deliberately.
  const token = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`
  const acquired = await withRedis(async (redis) => {
    const result = await redis.set(lockKey(key), token, "PX", LOCK_TTL_MS, "NX")
    return result === "OK"
  })

  if (acquired === false) {
    // Somebody else is refilling. Wait for their write rather than repeating it.
    const deadline = Date.now() + LOCK_WAIT_MS
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS))
      const retry = await readEntry<T>(key)
      if (retry.hit) return retry.value
    }
    // They are slow, gone, or the value is unserialisable. Do the work.
    return loader()
  }

  try {
    const value = await loader()
    if (value !== undefined) await writeEntry(key, value, options)
    return value
  } finally {
    if (acquired) {
      // Release only our own lock: a loader slower than LOCK_TTL_MS will have
      // had it expire and handed to somebody else, whose turn this is not.
      await withRedis((redis) =>
        redis.eval(
          `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end`,
          1,
          lockKey(key),
          token
        )
      )
    }
  }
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
