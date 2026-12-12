import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { DEFAULT_ANALYTICS_SETTINGS } from "@/lib/admin/validation/analytics"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { CMS_CACHE_LIFE, readWithFallback } from "./read"

/**
 * Whether the owner has analytics switched on, for the public layout.
 *
 * ## Why this goes through `use cache` rather than reading the settings
 *
 * The layout above it renders 133 pages that are worth prerendering. Anything
 * it awaits that is not cacheable makes every one of them dynamic — and the
 * settings reader holds a short time-based cache, so reading it directly here
 * put `Date.now()` into a prerender and the build refused, correctly.
 *
 * Cached and tagged like every other public setting, so switching analytics
 * off still takes effect on the next publish of the settings rather than
 * waiting out a TTL.
 *
 * It never throws. With no database the site renders without analytics, which
 * is the right direction to fail: a counting system must never be the reason
 * a page does not load.
 */
export async function isAnalyticsEnabled(): Promise<boolean> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.settings))
  cacheLife(CMS_CACHE_LIFE)

  return readWithFallback(
    "analytics settings",
    { key: "settings:analytics", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.settings], preview: false },
    async () => {
      const { readAnalyticsSettings } = await import("@/lib/server/services/settings-service")
      const settings = await readAnalyticsSettings()
      return settings.enabled
    },
    () => DEFAULT_ANALYTICS_SETTINGS.enabled
  )
}
