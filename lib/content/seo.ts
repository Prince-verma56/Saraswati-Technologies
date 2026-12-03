import "server-only"
import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import type { SeoTargetType } from "@/lib/admin/validation/seo"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { readSeoForPublic, type PublicSeo } from "@/lib/server/services/seo-service"
import { resolveImages } from "./media"
import { CMS_CACHE_LIFE, readWithFallback } from "./read"

async function getSeo(targetType: SeoTargetType, targetKey: string): Promise<PublicSeo | null> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.seo))
  cacheLife(CMS_CACHE_LIFE)
  return readWithFallback(
    "seo",
    { key: `seo:${targetType}:${targetKey}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.seo], preview: false },
    () => readSeoForPublic(targetType, targetKey),
    () => null
  )
}

/** The site-wide share image configured in the root layout. */
const DEFAULT_SHARE_IMAGE = {
  url: "/images/hero/saraswati-technologies-social-preview.jpg",
  width: 1200,
  height: 630,
  alt: "SAP cloud hosting environment from the Saraswati Technologies homepage video",
}

export interface SeoBase {
  title: string
  description: string
  path: string
  /** Built-in Open Graph image (public path), used when none is managed. */
  image?: { url: string; width?: number; height?: number; alt?: string }
}

/**
 * Published SEO for a route, layered over its built-in metadata. Managed titles
 * are absolute (the administrator controls the whole title). Canonical defaults
 * to the route's own path, so filter/query variants never become duplicates.
 */
export async function buildMetadata(targetType: SeoTargetType, targetKey: string, base: SeoBase): Promise<Metadata> {
  const seo = await getSeo(targetType, targetKey)
  const title = seo?.metaTitle ? { absolute: seo.metaTitle } : base.title
  const titleText = seo?.metaTitle || base.title
  const description = seo?.metaDescription || base.description
  let image = base.image ?? DEFAULT_SHARE_IMAGE
  if (seo?.ogImageId) {
    const resolved = (await resolveImages([seo.ogImageId]))[seo.ogImageId]
    if (resolved) image = { url: resolved.src, width: resolved.width ?? undefined, height: resolved.height ?? undefined, alt: resolved.alt }
  }
  // A page-level openGraph object replaces the root layout's entirely, so the
  // site-wide fields (type, locale, site name, default image) are restated here.
  const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: seo?.canonicalUrl || base.path },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "Saraswati Technologies",
      title: seo?.ogTitle || titleText,
      description: seo?.ogDescription || description,
      url: base.path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: seo?.ogTitle || titleText,
      description: seo?.ogDescription || description,
      images: [image.url],
    },
  }
  if (seo && (!seo.robotsIndex || !seo.robotsFollow)) {
    metadata.robots = { index: seo.robotsIndex, follow: seo.robotsFollow }
  }
  return metadata
}

/** JSON-LD for a route, when an administrator has supplied it. */
export async function getStructuredData(targetType: SeoTargetType, targetKey: string): Promise<Record<string, unknown> | null> {
  return (await getSeo(targetType, targetKey))?.structuredData ?? null
}
