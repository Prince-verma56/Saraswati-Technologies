import "server-only"
import { draftMode } from "next/headers"
import { cacheAside } from "@/lib/server/cache"
import { hasDatabase } from "@/lib/server/env"

/**
 * Shared plumbing for public reads. Order of precedence:
 *   1. Next.js `use cache` (static shell / in-memory, tag-invalidated on publish)
 *   2. Redis cache-aside (shared across instances, tag-invalidated on publish)
 *   3. PostgreSQL published snapshots (source of truth)
 *   4. Verified built-in content when no database is configured or it fails
 * Preview (Draft Mode, enabled only by an authenticated administrator) bypasses
 * both caches and reads drafts; drafts are never written to any cache.
 */

/** CMS content lifetime inside the Next.js cache; publishes expire it immediately. */
export const CMS_CACHE_LIFE = { stale: 300, revalidate: 900, expire: 86_400 } as const

export async function isPreview(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled
  } catch {
    return false
  }
}

export async function readWithFallback<T>(
  label: string,
  options: { key: string; ttlSeconds: number; tags: string[]; preview: boolean },
  loader: () => Promise<T>,
  fallback: () => T
): Promise<T> {
  if (!hasDatabase()) return fallback()
  try {
    if (options.preview) return await loader()
    return await cacheAside(options.key, { ttlSeconds: options.ttlSeconds, tags: options.tags }, loader)
  } catch (error) {
    console.error(`[content] ${label}: database unavailable, serving built-in content —`, error instanceof Error ? error.message : error)
    return fallback()
  }
}
