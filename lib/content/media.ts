import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { staticAssetAlt } from "@/lib/cms/static-assets"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { readWithFallback } from "./read"

export interface ResolvedImage {
  src: string
  alt: string
  width: number | null
  height: number | null
  /** SVGs are served as-is (next/image must not optimise them). */
  unoptimized: boolean
}

/**
 * Resolves media references (library ids or verified /public paths) to
 * renderable images. Unknown ids resolve to nothing rather than a broken image.
 */
export async function resolveImages(values: (string | null | undefined)[]): Promise<Record<string, ResolvedImage>> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.media))
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 })

  const unique = [...new Set(values.filter((value): value is string => Boolean(value)))].sort()
  const output: Record<string, ResolvedImage> = {}
  for (const value of unique) {
    if (value.startsWith("/")) output[value] = { src: value, alt: staticAssetAlt(value), width: null, height: null, unoptimized: value.endsWith(".svg") }
  }
  const ids = unique.filter((value) => UUID_PATTERN.test(value))
  if (ids.length === 0) return output

  const assets = await readWithFallback<Record<string, MediaSummary>>(
    "media",
    { key: `media:${ids.join(",")}`, ttlSeconds: CACHE_TTL.media, tags: [CACHE_TAGS.media], preview: false },
    async () => Object.fromEntries([...(await getMediaSummaries(ids)).entries()]),
    () => ({})
  )
  for (const [id, asset] of Object.entries(assets)) {
    output[id] = { src: asset.url, alt: asset.altText, width: asset.width, height: asset.height, unoptimized: asset.mimeType === "image/svg+xml" }
  }
  return output
}
