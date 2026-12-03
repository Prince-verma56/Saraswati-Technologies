/** SEO form state, shared by server pages (initial values) and the client form. */
export interface SeoFormValues {
  metaTitle: string
  metaDescription: string
  canonicalUrl: string
  ogTitle: string
  ogDescription: string
  ogImageId: string | null
  robotsIndex: boolean
  robotsFollow: boolean
  structuredData: string
}

export const EMPTY_SEO: SeoFormValues = {
  metaTitle: "",
  metaDescription: "",
  canonicalUrl: "",
  ogTitle: "",
  ogDescription: "",
  ogImageId: null,
  robotsIndex: true,
  robotsFollow: true,
  structuredData: "",
}

export function seoValuesFromRecord(
  record: {
    metaTitle: string
    metaDescription: string
    canonicalUrl: string
    ogTitle: string
    ogDescription: string
    ogImageId: string | null
    robotsIndex: boolean
    robotsFollow: boolean
    structuredData: Record<string, unknown> | null
  } | null
): SeoFormValues {
  if (!record) return EMPTY_SEO
  return {
    metaTitle: record.metaTitle,
    metaDescription: record.metaDescription,
    canonicalUrl: record.canonicalUrl,
    ogTitle: record.ogTitle,
    ogDescription: record.ogDescription,
    ogImageId: record.ogImageId,
    robotsIndex: record.robotsIndex,
    robotsFollow: record.robotsFollow,
    structuredData: record.structuredData ? JSON.stringify(record.structuredData, null, 2) : "",
  }
}
