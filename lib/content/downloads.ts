import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import type { DownloadCategorySummary } from "@/lib/admin/validation/downloads"
import {
  listDownloadCategories,
  readPublishedPackages,
  type PublishedSoftwarePackage,
} from "@/lib/server/services/software-package-service"
import {
  readPublishedDocuments,
  type PublishedInstallationDocument,
} from "@/lib/server/services/installation-document-service"
import { resolveImages, type ResolvedImage } from "./media"
import { CMS_CACHE_LIFE, readWithFallback } from "./read"

/**
 * The published download catalogue, for the public page.
 *
 * ## Why the cached readers only ever see the public view
 *
 * `use cache` entries are shared between every visitor. A reader that took
 * "is this person a verified customer?" as an argument would put one
 * customer's entitlement into a cache key and, sooner or later, one
 * customer's link into another visitor's page. So everything cached here is
 * the **public** projection: restricted resources appear with their addresses
 * stripped, and the only way to obtain one is the resolver route, which is
 * per-request, uncached, and checks the session itself.
 *
 * The consequence is deliberate: a signed-in customer's first view of a
 * restricted card shows "Sign in to download" and the button then resolves
 * the real link. That is one extra request on a page nobody visits twice a
 * minute, in exchange for an entitlement that cannot leak through a cache.
 *
 * ## Scheduled publication and the cache window
 *
 * A row scheduled for a future moment is filtered in SQL, so it becomes
 * visible on the first read after that moment — within the fifteen-minute
 * revalidation window rather than exactly on the second. Publishing by hand
 * invalidates the tag and is immediate.
 */

export interface DownloadCatalogue {
  packages: PublishedSoftwarePackage[]
  documents: PublishedInstallationDocument[]
  categories: DownloadCategorySummary[]
  images: Record<string, ResolvedImage>
}

export async function getDownloadCatalogue(): Promise<DownloadCatalogue> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.downloads), nextTag(CACHE_TAGS.downloadDocuments), nextTag(CACHE_TAGS.media))
  cacheLife(CMS_CACHE_LIFE)

  const [packages, documents, categories] = await Promise.all([
    readWithFallback(
      "software packages",
      { key: "downloads:packages", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.downloads], preview: false },
      () => readPublishedPackages({ entitled: false }),
      () => []
    ),
    readWithFallback(
      "installation guides",
      { key: "downloads:documents", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.downloadDocuments], preview: false },
      () => readPublishedDocuments({ entitled: false }),
      () => []
    ),
    readWithFallback(
      "download categories",
      { key: "downloads:categories", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.downloads], preview: false },
      () => listDownloadCategories(),
      () => []
    ),
  ])

  const images = await resolveImages(packages.map((item) => item.iconImageId))
  return { packages, documents, categories, images }
}

/**
 * Only the categories that currently hold something published.
 *
 * An empty shelf on a download page reads as a broken filter, so a category
 * exists in the UI exactly when a resource is filed under it.
 */
export function occupiedCategories(catalogue: DownloadCatalogue): DownloadCategorySummary[] {
  const used = new Set<string>([
    ...catalogue.packages.map((item) => item.categoryKey),
    ...catalogue.documents.map((item) => item.categoryKey),
  ])
  return catalogue.categories.filter((category) => used.has(category.key))
}

/** The platforms that actually have something to offer, in a stable order. */
export function occupiedPlatforms(catalogue: DownloadCatalogue): string[] {
  const order = ["windows", "macos", "linux", "cross_platform"]
  const used = new Set(catalogue.packages.map((item) => item.platform))
  return order.filter((platform) => used.has(platform as (typeof order)[number] & PublishedSoftwarePackage["platform"]))
}
