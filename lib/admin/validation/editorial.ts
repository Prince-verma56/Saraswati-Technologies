import { z } from "zod"
import { isSafeHref, UUID_PATTERN } from "@/lib/cms/fields"
import { DEFAULT_SERVICE_PRICING_INPUT, servicePricingSchema } from "./pricing"

/** URL slugs: lowercase words separated by single hyphens. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Use at least 2 characters.")
  .max(120, "Use at most 120 characters.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens only.")
  .refine((value) => !["new", "edit", "admin", "api", "category"].includes(value), "This slug is reserved.")

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
}

/** Media reference: library asset id, or a verified /public default path. */
export const mediaRefSchema = z
  .string()
  .max(500)
  .refine((value) => UUID_PATTERN.test(value) || (value.startsWith("/") && !value.startsWith("//")), "Select an image from the media library.")
  .nullable()

const listText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)
const textList = (maxItem: number, maxItems: number) =>
  z.array(listText(maxItem)).max(maxItems, `Add at most ${maxItems} items.`).transform((items) => items.filter((item) => item !== ""))

/** Library asset id only (editorial entities reference uploaded/registered media). */
export const mediaIdSchema = z.uuid("Select an image from the media library.").nullable()

export const galleryItemSchema = z.object({
  mediaId: z.uuid("Select an image from the media library."),
  caption: listText(200),
})

// ── Services ────────────────────────────────────────────────────────────────

export const SERVICE_LAYOUTS = ["feature", "split", "split-reverse", "process", "spec"] as const
export const SERVICE_LAYOUT_LABELS: Record<(typeof SERVICE_LAYOUTS)[number], string> = {
  feature: "Feature — wide image with key features",
  split: "Split — image left, text right",
  "split-reverse": "Split reversed — text left, image right",
  process: "Process — numbered technical scope stages",
  spec: "Specification — dark panel with key features",
}

export const serviceInputSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, "Enter a title.").max(160),
  slug: slugSchema,
  category: listText(80),
  shortDescription: listText(320),
  fullDescription: listText(6000),
  coverImageId: mediaIdSchema,
  gallery: z.array(galleryItemSchema).max(12, "Add at most 12 gallery images."),
  keyFeatures: textList(200, 16),
  technicalScope: z
    .array(z.object({ title: listText(80), description: listText(400) }))
    .max(12, "Add at most 12 scope items.")
    .transform((items) => items.filter((item) => item.title !== "" || item.description !== "")),
  layout: z.enum(SERVICE_LAYOUTS),
  /** Commercial block. Absent from revisions taken before pricing existed. */
  pricing: servicePricingSchema.default(DEFAULT_SERVICE_PRICING_INPUT),
})
export type ServiceInput = z.input<typeof serviceInputSchema>
export type ServiceData = z.output<typeof serviceInputSchema>

// ── Case studies ────────────────────────────────────────────────────────────

const httpsLink = z
  .string()
  .trim()
  .max(500)
  .refine((value) => isSafeHref(value) && !value.startsWith("mailto:") && !value.startsWith("tel:"), "Use a site path or https:// link.")

export const caseStudyInputSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, "Enter a title.").max(180),
  slug: slugSchema,
  clientName: listText(160),
  clientDisplayApproved: z.boolean(),
  industry: listText(120),
  brief: listText(600),
  challenge: listText(4000),
  scopeOfWork: listText(4000),
  solution: listText(4000),
  outcome: listText(4000),
  coverImageId: mediaIdSchema,
  gallery: z.array(galleryItemSchema).max(16, "Add at most 16 gallery images."),
  supportingLinks: z.array(z.object({ label: listText(80).min(1, "Enter a label."), url: httpsLink })).max(6),
})
export type CaseStudyInput = z.input<typeof caseStudyInputSchema>
export type CaseStudyData = z.output<typeof caseStudyInputSchema>

// ── Careers ─────────────────────────────────────────────────────────────────

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "internship"] as const
export const EMPLOYMENT_TYPE_LABELS: Record<(typeof EMPLOYMENT_TYPES)[number], string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
}

export const jobInputSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, "Enter a job title.").max(160),
  slug: slugSchema,
  department: listText(120),
  location: listText(160),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  experience: listText(160),
  description: listText(6000),
  responsibilities: textList(300, 20),
  requiredSkills: textList(200, 20),
  applicationInstructions: listText(2000),
  deadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
    .nullable(),
})
export type JobInput = z.input<typeof jobInputSchema>
export type JobData = z.output<typeof jobInputSchema>

export const reorderSchema = z.object({ ids: z.array(z.uuid()).min(1).max(500) })
export const idSchema = z.object({ id: z.uuid() })
export const restoreRevisionSchema = z.object({ id: z.uuid(), revisionId: z.uuid() })

/** Publish-time completeness rules, shared by the editor (hints) and the server (enforced). */
export function serviceRequiredErrors(data: ServiceData): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  if (!data.category) errors.category = ["Category is required to publish."]
  if (!data.shortDescription) errors.shortDescription = ["Short description is required to publish."]
  if (!data.coverImageId) errors.coverImageId = ["Select a cover image to publish."]
  if (data.keyFeatures.length === 0 && data.technicalScope.length === 0) {
    errors.keyFeatures = ["Add key features or technical scope before publishing."]
  }
  data.technicalScope.forEach((item, index) => {
    if (!item.title) errors[`technicalScope.${index}.title`] = ["Each scope item needs a title."]
  })
  return errors
}

export function caseStudyRequiredErrors(data: CaseStudyData): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  for (const key of ["industry", "brief", "challenge", "solution"] as const) {
    if (!data[key]) errors[key] = ["Required to publish."]
  }
  if (!data.coverImageId) errors.coverImageId = ["Select a cover image to publish."]
  if (data.clientName && !data.clientDisplayApproved) {
    errors.clientDisplayApproved = ["Confirm the client approved being named, or clear the client name."]
  }
  return errors
}

export function jobRequiredErrors(data: JobData, today: string): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  if (!data.location) errors.location = ["Location is required to publish."]
  if (!data.description) errors.description = ["Description is required to publish."]
  if (data.responsibilities.length === 0) errors.responsibilities = ["Add at least one responsibility."]
  if (!data.applicationInstructions) errors.applicationInstructions = ["Explain how to apply."]
  if (data.deadline && data.deadline < today) errors.deadline = ["The deadline has passed."]
  return errors
}
