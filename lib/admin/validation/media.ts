import { z } from "zod"

export const MEDIA_CATEGORIES = ["hero", "company", "products", "services", "case_studies", "banners", "general"] as const
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number]

export const MEDIA_CATEGORY_LABELS: Record<MediaCategory, string> = {
  hero: "Hero",
  company: "Company",
  products: "Products",
  services: "Services",
  case_studies: "Case Studies",
  banners: "Banners",
  general: "General",
}

export const ACCEPTED_UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"] as const

export const mediaMetadataSchema = z.object({
  id: z.uuid(),
  displayName: z.string().trim().min(1, "Enter a name.").max(200),
  altText: z
    .string()
    .trim()
    .max(300, "Keep alt text under 300 characters.")
    .refine((value) => !/^(image|photo|picture|img)\b/i.test(value), "Describe the image itself, not that it is an image."),
  category: z.enum(MEDIA_CATEGORIES),
})
export type MediaMetadataInput = z.input<typeof mediaMetadataSchema>

export const mediaUploadFieldsSchema = z.object({
  altText: z.string().trim().max(300).default(""),
  category: z.enum(MEDIA_CATEGORIES).default("general"),
  displayName: z.string().trim().max(200).optional(),
})

/** Compact asset description passed to pickers and previews. */
export interface MediaSummary {
  id: string
  url: string
  displayName: string
  fileName: string
  altText: string
  mimeType: string
  width: number | null
  height: number | null
  sizeBytes: number
  category: MediaCategory
  provider: "static" | "local" | "s3"
  usageCount: number
  updatedAt: string
}

export function mediaUrl(asset: { id: string; provider: string; storageKey: string; version: number; fileName: string }): string {
  if (asset.provider === "static") return asset.storageKey
  return `/media/${asset.id}/${asset.version}/${encodeURIComponent(asset.fileName)}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
