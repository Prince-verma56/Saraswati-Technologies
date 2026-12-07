import { z } from "zod"
import { CATALOGUE_CATEGORIES, CATALOGUE_DEPLOYMENTS } from "@/data/catalogue/products-repository"
import { mediaRefSchema, slugSchema } from "./editorial"

/**
 * Catalogue product identity, configuration, display placement and SEO.
 *
 * The commercial layer is deliberately absent: price, tax and variants belong
 * to `product_pricing` and are edited through the existing pricing form under
 * its own `pricing.edit` permission. An administrator may hold one permission
 * without the other, so the two never travel in a single payload.
 *
 * Nothing here is mandatory beyond what identifies a product. The brief asks
 * that irrelevant fields are not forced on administrators, so a service-type
 * product is never made to supply a licence term or a delivery estimate.
 */

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
}

export const PRODUCT_TYPES = ["digital", "physical", "service"] as const
export type ProductType = (typeof PRODUCT_TYPES)[number]

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  service: "Service — provisioned and supported by the team",
  digital: "Digital — delivered as access or a download",
  physical: "Physical — shipped hardware",
}

export const FULFILMENT_STATUSES = ["available", "request_pricing", "consultation_required", "unavailable"] as const
export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number]

export const FULFILMENT_STATUS_LABELS: Record<FulfilmentStatus, string> = {
  available: "Available to order",
  request_pricing: "Request pricing",
  consultation_required: "Consultation required",
  unavailable: "Not currently offered",
}

export const PRODUCT_BADGES = ["none", "new", "popular", "best_seller"] as const
export type ProductBadge = (typeof PRODUCT_BADGES)[number]

export const PRODUCT_BADGE_LABELS: Record<ProductBadge, string> = {
  none: "No badge",
  new: "New",
  popular: "Popular",
  best_seller: "Best seller",
}

export const PRODUCT_SORTS = ["updated", "newest", "price-asc", "price-desc", "name-asc", "name-desc"] as const
export type ProductSort = (typeof PRODUCT_SORTS)[number]

export const PRODUCT_SORT_LABELS: Record<ProductSort, string> = {
  updated: "Recently updated",
  newest: "Newest first",
  "price-asc": "Price — low to high",
  "price-desc": "Price — high to low",
  "name-asc": "Name — A to Z",
  "name-desc": "Name — Z to A",
}

/** The five verified families, without the synthetic "All" entry. */
export const PRODUCT_CATEGORIES = CATALOGUE_CATEGORIES.filter((value) => value !== "All") as string[]
export const PRODUCT_DEPLOYMENTS = CATALOGUE_DEPLOYMENTS as readonly string[]

const trimmed = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

const textList = (maxItem: number, maxItems: number) =>
  z
    .array(z.string().trim().max(maxItem))
    .max(maxItems, `Add at most ${maxItems} items.`)
    .transform((items) => items.filter((item) => item !== ""))

/**
 * A SKU is optional and never generated. An invented identifier would look
 * authoritative on an invoice while referring to nothing the business holds.
 */
const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(64)
  .refine((value) => value === "" || /^[A-Z0-9][A-Z0-9._/-]*$/.test(value), "Use letters, numbers and - . _ / only.")

/** Key/value specification rows, kept as a list in the form and mapped on save. */
export const specificationRowSchema = z.object({
  label: trimmed(80),
  value: trimmed(300),
})

export const productGalleryItemSchema = z.object({
  mediaRef: z
    .string()
    .trim()
    .min(1, "Select an image.")
    .max(500),
  altText: trimmed(300),
})

export const productInputSchema = z
  .object({
    id: z.uuid().optional(),

    // Section A — basic information
    title: z.string().trim().min(2, "Enter a product name.").max(200),
    slug: slugSchema,
    sku: skuSchema,
    subtitle: trimmed(240),
    shortDescription: trimmed(320),
    fullDescription: trimmed(8000),
    category: z.string().trim().min(1, "Choose a family."),
    deployment: z.string().trim().min(1, "Choose a deployment."),
    productType: z.enum(PRODUCT_TYPES),
    brand: trimmed(80),
    status: z.enum(PRODUCT_STATUSES),

    // Section B — media
    primaryImage: mediaRefSchema,
    gallery: z.array(productGalleryItemSchema).max(12, "Add at most 12 gallery images."),

    // Section D — configuration
    fulfilmentStatus: z.enum(FULFILMENT_STATUSES),
    deliveryEstimate: trimmed(120),
    features: textList(240, 24),
    specifications: z
      .array(specificationRowSchema)
      .max(30, "Add at most 30 specifications.")
      .transform((rows) => rows.filter((row) => row.label !== "")),
    requirements: textList(240, 16),
    tags: textList(40, 16),
    licenceType: trimmed(80),
    accessDuration: trimmed(80),

    // Section E — website display
    featured: z.boolean(),
    showOnHomepage: z.boolean(),
    showInCatalogue: z.boolean(),
    badge: z.enum(PRODUCT_BADGES),
    displayOrder: z.number().int().min(0).max(9999),
    relatedSlugs: z.array(z.string().trim().max(160)).max(8, "Link at most 8 related products."),

    // Section F — SEO
    seoTitle: trimmed(200),
    seoDescription: trimmed(320),
    seoImage: mediaRefSchema,
    seoNoIndex: z.boolean(),
    canonicalPath: z
      .string()
      .trim()
      .max(300)
      .refine((value) => value === "" || (value.startsWith("/") && !value.startsWith("//")), "Use a path beginning with / , not a full URL."),
  })
  .superRefine((data, ctx) => {
    // Publishing is the point at which a visitor sees the product, so the
    // fields a card cannot render without become required only here.
    if (data.status !== "published") return
    if (data.shortDescription === "") {
      ctx.addIssue({ code: "custom", path: ["shortDescription"], message: "A published product needs a short description for its card." })
    }
    if (!data.primaryImage) {
      ctx.addIssue({ code: "custom", path: ["primaryImage"], message: "A published product needs a main image." })
    }
  })

export type ProductInput = z.infer<typeof productInputSchema>

export const DEFAULT_PRODUCT_INPUT: ProductInput = {
  title: "",
  slug: "",
  sku: "",
  subtitle: "",
  shortDescription: "",
  fullDescription: "",
  category: PRODUCT_CATEGORIES[0] ?? "ERP Solutions",
  deployment: PRODUCT_DEPLOYMENTS[0] ?? "Cloud",
  productType: "service",
  brand: "",
  status: "draft",
  primaryImage: null,
  gallery: [],
  fulfilmentStatus: "request_pricing",
  deliveryEstimate: "",
  features: [],
  specifications: [],
  requirements: [],
  tags: [],
  licenceType: "",
  accessDuration: "",
  featured: false,
  showOnHomepage: false,
  showInCatalogue: true,
  badge: "none",
  displayOrder: 0,
  relatedSlugs: [],
  seoTitle: "",
  seoDescription: "",
  seoImage: null,
  seoNoIndex: false,
  canonicalPath: "",
}

/** List filters. Every value is applied by the database query, not in memory. */
export const productFiltersSchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
  deployment: z.string().trim().max(40).optional(),
  fulfilment: z.enum(FULFILMENT_STATUSES).optional(),
  featured: z.boolean().optional(),
  sort: z.enum(PRODUCT_SORTS).optional(),
})

export type ProductFilters = z.infer<typeof productFiltersSchema>

export const productStatusChangeSchema = z.object({
  id: z.uuid(),
  status: z.enum(PRODUCT_STATUSES),
})

export const productIdSchema = z.object({ id: z.uuid() })

export const productReorderSchema = z.object({
  order: z.array(z.object({ id: z.uuid(), displayOrder: z.number().int().min(0).max(9999) })).max(200),
})
