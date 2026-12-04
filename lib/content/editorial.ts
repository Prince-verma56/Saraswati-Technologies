import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { SERVICES, type ServiceChapter } from "@/content/services"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import {
  findCaseStudyRedirect,
  readCaseStudyDraftBySlug,
  readPublishedCaseStudies,
  readPublishedCaseStudyBySlug,
  type PublishedCaseStudy,
} from "@/lib/server/services/case-study-service"
import { readJobDraftBySlug, readOpenJobBySlug, readOpenJobs, type PublishedJob } from "@/lib/server/services/job-service"
import {
  findServiceRedirect,
  readPublishedServiceBySlug,
  readPublishedServices,
  readServiceDraftBySlug,
  type PublishedService,
} from "@/lib/server/services/service-catalog"
import { resolveImages, type ResolvedImage } from "./media"
import { CMS_CACHE_LIFE, isPreview, readWithFallback } from "./read"
import { getSystemSettings } from "./site"

/** Chapters for the handcrafted /services page, from published Services entries. */
export async function getServiceChapters(): Promise<ServiceChapter[]> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.services), nextTag(CACHE_TAGS.media))
  cacheLife(CMS_CACHE_LIFE)
  const published = await readWithFallback(
    "services",
    { key: "services:published", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.services], preview: false },
    readPublishedServices,
    () => null
  )
  if (!published) return SERVICES
  const images = await resolveImages(published.map((service) => service.coverImageId))
  return published.map((service) => {
    const image = service.coverImageId ? images[service.coverImageId] : undefined
    return {
      id: service.slug,
      label: service.category || service.title,
      title: service.title,
      summary: service.shortDescription,
      visual: image?.src ?? "/images/services/services-sap-glass.png",
      visualAlt: image?.alt ?? "",
      layout: service.layout,
      deliverables: service.keyFeatures,
      steps: service.technicalScope.map((item) => ({ title: item.title, text: item.description })),
      detailHref: `/services/${service.slug}`,
      pricing: service.pricing
        ? {
            mode: service.pricing.pricingMode,
            amount: service.pricing.priceAmount,
            currency: "INR",
            label: service.pricing.priceLabel,
            billingPeriod: service.pricing.billingPeriod,
            taxDisplayText: service.pricing.taxDisplayText,
            taxRatePercent: service.pricing.taxRatePercent ?? null,
            taxInclusive: service.pricing.taxInclusive ?? true,
            pricingDescription: service.pricing.pricingDescription,
            showPrice: service.pricing.showPrice,
          }
        : undefined,
    }
  })
}

export type EntityLookup<T> =
  | { kind: "found"; item: T; images: Record<string, ResolvedImage>; preview: boolean }
  | { kind: "redirect"; slug: string }
  | { kind: "missing" }

async function withImages<T extends { coverImageId: string | null; gallery: { mediaId: string }[] }>(item: T, preview: boolean): Promise<EntityLookup<T>> {
  const images = await resolveImages([item.coverImageId, ...item.gallery.map((entry) => entry.mediaId)])
  return { kind: "found", item, images, preview }
}

export async function getServiceBySlug(slug: string): Promise<EntityLookup<PublishedService>> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.services), nextTag(CACHE_TAGS.media))
  cacheLife(CMS_CACHE_LIFE)
  const preview = await isPreview()
  const item = await readWithFallback(
    "service",
    { key: `services:slug:${slug}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.services], preview },
    () => (preview ? readServiceDraftBySlug(slug) : readPublishedServiceBySlug(slug)),
    () => null
  )
  if (item) return withImages(item, preview)
  const redirect = await readWithFallback("service redirect", { key: `services:redirect:${slug}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.services], preview }, () => findServiceRedirect(slug), () => null)
  return redirect ? { kind: "redirect", slug: redirect } : { kind: "missing" }
}

export async function getPublishedCaseStudies(): Promise<{ items: PublishedCaseStudy[]; images: Record<string, ResolvedImage> }> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.caseStudies), nextTag(CACHE_TAGS.media))
  cacheLife(CMS_CACHE_LIFE)
  const items = await readWithFallback(
    "case studies",
    { key: "case-studies:published", ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.caseStudies], preview: false },
    readPublishedCaseStudies,
    () => []
  )
  return { items, images: await resolveImages(items.map((item) => item.coverImageId)) }
}

export async function getCaseStudyBySlug(slug: string): Promise<EntityLookup<PublishedCaseStudy>> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.caseStudies), nextTag(CACHE_TAGS.media))
  cacheLife(CMS_CACHE_LIFE)
  const preview = await isPreview()
  const item = await readWithFallback(
    "case study",
    { key: `case-studies:slug:${slug}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.caseStudies], preview },
    () => (preview ? readCaseStudyDraftBySlug(slug) : readPublishedCaseStudyBySlug(slug)),
    () => null
  )
  if (item) return withImages(item, preview)
  const redirect = await readWithFallback("case study redirect", { key: `case-studies:redirect:${slug}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.caseStudies], preview }, () => findCaseStudyRedirect(slug), () => null)
  return redirect ? { kind: "redirect", slug: redirect } : { kind: "missing" }
}

/** Open positions, or null when the Careers module is switched off. */
export async function getOpenJobs(): Promise<PublishedJob[] | null> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.jobs), nextTag(CACHE_TAGS.settings))
  // Deadlines pass with time, so this list refreshes hourly even without a publish.
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 })
  const settings = await getSystemSettings()
  if (!settings.careersEnabled) return null
  return readWithFallback("jobs", { key: "jobs:open", ttlSeconds: 15 * 60, tags: [CACHE_TAGS.jobs], preview: false }, readOpenJobs, () => [])
}

export async function getJobBySlug(slug: string): Promise<{ job: PublishedJob; preview: boolean } | null> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.jobs), nextTag(CACHE_TAGS.settings))
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 })
  const settings = await getSystemSettings()
  const preview = await isPreview()
  if (!settings.careersEnabled && !preview) return null
  const job = await readWithFallback(
    "job",
    { key: `jobs:slug:${slug}`, ttlSeconds: 15 * 60, tags: [CACHE_TAGS.jobs], preview },
    () => (preview ? readJobDraftBySlug(slug) : readOpenJobBySlug(slug)),
    () => null
  )
  return job ? { job, preview } : null
}
