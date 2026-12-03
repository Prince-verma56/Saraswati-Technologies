import { z } from "zod"

export const SEO_TARGET_TYPES = ["page", "service", "case_study", "job"] as const
export type SeoTargetType = (typeof SEO_TARGET_TYPES)[number]

/** Guidance only: longer text is allowed but flagged, never silently cut. */
export const SEO_GUIDANCE = {
  metaTitle: { ideal: [30, 60] as const, max: 200 },
  metaDescription: { ideal: [70, 160] as const, max: 400 },
}

export function isValidCanonical(value: string): boolean {
  if (value === "") return true
  if (value.startsWith("/") && !value.startsWith("//")) return /^\/[\w\-./~%]*$/.test(value)
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password && !url.hash
  } catch {
    return false
  }
}

export const seoInputSchema = z
  .object({
    targetType: z.enum(SEO_TARGET_TYPES),
    targetKey: z.string().min(1).max(120),
    metaTitle: z.string().trim().max(SEO_GUIDANCE.metaTitle.max),
    metaDescription: z.string().trim().max(SEO_GUIDANCE.metaDescription.max),
    canonicalUrl: z
      .string()
      .trim()
      .max(500)
      .refine(isValidCanonical, "Use a site path (/services) or a full https:// URL without credentials or #fragment."),
    ogTitle: z.string().trim().max(200),
    ogDescription: z.string().trim().max(400),
    ogImageId: z.uuid().nullable(),
    robotsIndex: z.boolean(),
    robotsFollow: z.boolean(),
    structuredData: z
      .string()
      .max(8000, "Keep structured data under 8,000 characters.")
      .refine((value) => {
        if (value.trim() === "") return true
        try {
          const parsed = JSON.parse(value)
          return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) && typeof parsed["@context"] === "string"
        } catch {
          return false
        }
      }, "Enter a JSON-LD object with an @context, or leave empty."),
    /** Required when switching an important page to noindex. */
    confirmNoindex: z.boolean().default(false),
  })
export type SeoInput = z.input<typeof seoInputSchema>
export type SeoData = z.output<typeof seoInputSchema>

export interface SeoWarning {
  field: string
  message: string
}

export function seoWarnings(data: Pick<SeoData, "metaTitle" | "metaDescription" | "robotsIndex">, important: boolean): SeoWarning[] {
  const warnings: SeoWarning[] = []
  const title = data.metaTitle.length
  const description = data.metaDescription.length
  if (title === 0) warnings.push({ field: "metaTitle", message: "No meta title: the page's built-in title is used." })
  else if (title < SEO_GUIDANCE.metaTitle.ideal[0]) warnings.push({ field: "metaTitle", message: "Short title; search results may show extra text." })
  else if (title > SEO_GUIDANCE.metaTitle.ideal[1]) warnings.push({ field: "metaTitle", message: "Titles over ~60 characters are often truncated." })
  if (description === 0) warnings.push({ field: "metaDescription", message: "No meta description: the built-in description is used." })
  else if (description < SEO_GUIDANCE.metaDescription.ideal[0]) warnings.push({ field: "metaDescription", message: "Short description; consider adding detail." })
  else if (description > SEO_GUIDANCE.metaDescription.ideal[1]) warnings.push({ field: "metaDescription", message: "Descriptions over ~160 characters are often truncated." })
  if (!data.robotsIndex && important) warnings.push({ field: "robotsIndex", message: "This is a primary page: noindex removes it from search results." })
  return warnings
}
