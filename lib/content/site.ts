import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { defaultPageContent, type PageContent, type PageDefinition } from "@/lib/cms/define"
import { collectImageRefs } from "@/lib/cms/fields"
import { DEFAULT_BUSINESS_IDENTITY, publicBusinessIdentity, type PublicBusinessIdentity } from "@/lib/admin/validation/business-identity"
import { DEFAULT_COMMERCE_SETTINGS, type CommerceSettings } from "@/lib/admin/validation/commerce"
import { DEFAULT_COMPANY_SETTINGS, DEFAULT_SYSTEM_SETTINGS, type CompanySettings, type SystemSettings } from "@/lib/admin/validation/settings"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { readPageSections } from "@/lib/server/services/page-service"
import { readBusinessIdentity, readCommerceSettings, readCompanySettings, readSystemSettings } from "@/lib/server/services/settings-service"
import { resolveImages, type ResolvedImage } from "./media"
import { CMS_CACHE_LIFE, isPreview, readWithFallback } from "./read"

export type PublicCompanySettings = CompanySettings & { logoImage: ResolvedImage | null }

/** Company-wide contact details used by the footer, contact page and CTAs. */
export async function getCompanySettings(): Promise<PublicCompanySettings> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.settings))
  cacheLife(CMS_CACHE_LIFE)
  const settings = await readWithFallback(
    "company settings",
    { key: "settings:company", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.settings], preview: false },
    async () => {
      const { version: _version, updatedAt: _updatedAt, ...rest } = await readCompanySettings()
      void _version
      void _updatedAt
      return rest
    },
    () => DEFAULT_COMPANY_SETTINGS
  )
  const images = await resolveImages([settings.logo])
  return { ...settings, logoImage: settings.logo ? images[settings.logo] ?? null : null }
}

/**
 * Registration identifiers the business has approved for publication.
 *
 * The gate lives in `publicBusinessIdentity`, which only returns an identifier
 * once the record is marked verified internally AND that identifier's
 * visibility switch is on. The internal review note never passes through here.
 */
export async function getBusinessIdentity(): Promise<PublicBusinessIdentity> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.settings))
  cacheLife(CMS_CACHE_LIFE)
  const identity = await readWithFallback(
    "business identity",
    { key: "settings:business", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.settings], preview: false },
    async () => {
      const { version: _version, updatedAt: _updatedAt, updatedById: _updatedById, ...rest } = await readBusinessIdentity()
      void _version
      void _updatedAt
      void _updatedById
      return rest
    },
    () => DEFAULT_BUSINESS_IDENTITY
  )
  return publicBusinessIdentity(identity)
}

/** Tax defaults and display currencies, as every price on the site needs them. */
export async function getCommerceSettings(): Promise<CommerceSettings> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.settings))
  cacheLife(CMS_CACHE_LIFE)
  return readWithFallback(
    "commerce settings",
    { key: "settings:commerce", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.settings], preview: false },
    async () => {
      const { version: _version, ...rest } = await readCommerceSettings()
      void _version
      return rest
    },
    () => DEFAULT_COMMERCE_SETTINGS
  )
}

export async function getSystemSettings(): Promise<SystemSettings> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.settings))
  cacheLife(CMS_CACHE_LIFE)
  return readWithFallback(
    "system settings",
    { key: "settings:system", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.settings], preview: false },
    readSystemSettings,
    () => DEFAULT_SYSTEM_SETTINGS
  )
}

export interface LivePage<P extends PageDefinition> {
  content: PageContent<P>
  images: Record<string, ResolvedImage>
  /** True when served from the CMS (published or preview) rather than built-in content. */
  managed: boolean
  preview: boolean
}

/** Draft Mode is read inside the cached scope, so public pages stay static; previews re-run per request. */
async function loadPage(pageKey: string) {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.page(pageKey)))
  cacheLife(CMS_CACHE_LIFE)
  const preview = await isPreview()
  const sections = await readWithFallback(
    `page ${pageKey}`,
    { key: `page:${pageKey}`, ttlSeconds: CACHE_TTL.content, tags: [CACHE_TAGS.page(pageKey)], preview },
    () => readPageSections(pageKey, { draft: preview }),
    () => null
  )
  return { sections, preview }
}

/**
 * Typed content for a CMS page. Returns null only for pages that have no
 * built-in content and are not published (the route should 404).
 */
export async function getPageContent<P extends PageDefinition>(definition: P): Promise<LivePage<P> | null> {
  const { sections, preview } = await loadPage(definition.key)
  if (!sections) {
    if (!definition.liveWithoutPublish) return null
    const content = defaultPageContent(definition)
    return { content, images: await imagesFor(definition, content), managed: false, preview }
  }
  const byKey = new Map(sections.map((section) => [section.key, section]))
  const content = defaultPageContent(definition)
  const record = content.sections as Record<string, { visible: boolean; data: unknown }>
  for (const section of definition.sections) {
    const stored = byKey.get(section.key)
    if (stored) record[section.key] = { visible: stored.visible, data: stored.data }
  }
  const order = sections.map((section) => section.key).filter((key) => definition.sections.some((section) => section.key === key))
  for (const section of definition.sections) if (!order.includes(section.key)) order.push(section.key)
  content.order = order as PageContent<P>["order"]
  return { content, images: await imagesFor(definition, content), managed: true, preview }
}

async function imagesFor(definition: PageDefinition, content: PageContent<PageDefinition>) {
  const values: string[] = []
  const record = content.sections as Record<string, { data: Record<string, unknown> }>
  for (const section of definition.sections) {
    for (const ref of collectImageRefs(section.fields, record[section.key]?.data ?? {})) values.push(ref.value)
  }
  return resolveImages(values)
}

/** Picks a resolved image, falling back to the given built-in path. */
export function pickImage(images: Record<string, ResolvedImage>, value: string | null | undefined, fallbackPath: string, fallbackAlt: string): ResolvedImage {
  if (value && images[value]) return images[value]
  return { src: fallbackPath, alt: fallbackAlt, width: null, height: null, unoptimized: false }
}
