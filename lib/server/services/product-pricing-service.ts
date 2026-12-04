import "server-only"
import { asc, eq, inArray } from "drizzle-orm"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { VERIFIED_PRODUCT_PRICING, pricingSourceNote } from "@/data/catalogue/product-pricing-source"
import type { ProductPricingData } from "@/lib/admin/validation/pricing"
import { formatRupees, isPricingExpired, isoToday } from "@/lib/pricing/format"
import type { PricingMode, ProductPricing, ProductPricingMap } from "@/lib/pricing/types"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { productPricing } from "../db/schema"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"

type PricingRow = typeof productPricing.$inferSelect

const CATALOGUE_SLUGS = new Set(ALL_CATALOGUE_PRODUCTS.map((product) => product.slug))

/**
 * Public shape. Two things happen here and nowhere else: the internal pricing
 * note is dropped, and a record whose validity date has passed is withdrawn —
 * so a stale figure never reaches a component, and no component has to read
 * the clock while rendering.
 */
function toPublic(row: PricingRow, today = isoToday()): ProductPricing {
  return {
    slug: row.productSlug,
    mode: row.pricingMode as PricingMode,
    amount: row.priceAmount,
    currency: "INR",
    label: row.priceLabel,
    billingPeriod: row.billingPeriod,
    taxDisplayText: row.taxDisplayText,
    variants: row.variants,
    showPrice: row.showPrice && !isPricingExpired(row.validUntil, today),
    validUntil: row.validUntil,
  }
}

function toInput(row: PricingRow): ProductPricingData {
  return {
    productSlug: row.productSlug,
    pricingMode: row.pricingMode as PricingMode,
    priceAmount: row.priceAmount,
    currency: "INR",
    priceLabel: row.priceLabel,
    billingPeriod: row.billingPeriod,
    taxDisplayText: row.taxDisplayText,
    pricingNotes: row.pricingNotes,
    variants: row.variants.map((variant) => ({ label: variant.label, amount: variant.amount, note: variant.note ?? "" })),
    showPrice: row.showPrice,
    validUntil: row.validUntil,
  }
}

/** The verified built-in figure for a product, used before anyone has edited it. */
export function builtInPricingInput(slug: string): ProductPricingData {
  const verified = VERIFIED_PRODUCT_PRICING[slug]
  return {
    productSlug: slug,
    pricingMode: verified?.mode ?? "quote",
    priceAmount: verified?.amount ?? null,
    currency: "INR",
    priceLabel: verified?.label ?? "",
    billingPeriod: verified?.billingPeriod ?? "",
    taxDisplayText: verified?.taxDisplayText ?? "",
    pricingNotes: pricingSourceNote(slug),
    variants: (verified?.variants ?? []).map((variant) => ({ label: variant.label, amount: variant.amount, note: variant.note ?? "" })),
    showPrice: verified?.showPrice ?? true,
    validUntil: null,
  }
}

function columns(data: ProductPricingData) {
  return {
    pricingMode: data.pricingMode,
    priceAmount: data.pricingMode === "quote" || data.pricingMode === "contact" ? null : data.priceAmount,
    currency: "INR",
    priceLabel: data.priceLabel,
    billingPeriod: data.billingPeriod,
    taxDisplayText: data.taxDisplayText,
    pricingNotes: data.pricingNotes,
    variants: data.variants.filter((variant) => variant.label !== "").map((variant) => ({ label: variant.label, amount: variant.amount, ...(variant.note ? { note: variant.note } : {}) })),
    showPrice: data.showPrice,
    validUntil: data.validUntil,
  }
}

/** Human-readable price, used in the audit trail so a change is readable later. */
function describe(data: Pick<ProductPricingData, "pricingMode" | "priceAmount" | "billingPeriod" | "showPrice">): string {
  if (!data.showPrice) return "hidden"
  if (data.pricingMode === "quote") return "Request a quote"
  if (data.pricingMode === "contact") return "Contact for pricing"
  if (data.priceAmount === null) return "no amount"
  const prefix = data.pricingMode === "from" ? "From " : ""
  return `${prefix}${formatRupees(data.priceAmount)}${data.billingPeriod ? ` for ${data.billingPeriod}` : ""}`
}

/** Admin list: every catalogue product, with its stored row where one exists. */
export interface PricingListItem {
  slug: string
  title: string
  category: string
  deployment: string
  featured: boolean
  stored: boolean
  pricing: ProductPricingData
  updatedAt: string | null
}

export async function listProductPricing(): Promise<PricingListItem[]> {
  const rows = await getDb().select().from(productPricing).orderBy(asc(productPricing.productSlug))
  const bySlug = new Map(rows.map((row) => [row.productSlug, row]))
  return ALL_CATALOGUE_PRODUCTS.map((product) => {
    const row = bySlug.get(product.slug)
    return {
      slug: product.slug,
      title: product.title,
      category: product.category,
      deployment: product.deployment,
      featured: product.featured,
      stored: Boolean(row),
      pricing: row ? toInput(row) : builtInPricingInput(product.slug),
      updatedAt: row?.updatedAt.toISOString() ?? null,
    }
  })
}

export async function getProductPricing(slug: string): Promise<{ pricing: ProductPricingData; stored: boolean; updatedAt: string | null } | null> {
  if (!CATALOGUE_SLUGS.has(slug)) return null
  const [row] = await getDb().select().from(productPricing).where(eq(productPricing.productSlug, slug))
  return row
    ? { pricing: toInput(row), stored: true, updatedAt: row.updatedAt.toISOString() }
    : { pricing: builtInPricingInput(slug), stored: false, updatedAt: null }
}

/**
 * Upsert one product's commercial information. The previous and new published
 * price are both written to the append-only audit trail; the internal note is
 * recorded only as a changed-field name, never as a value.
 */
export async function saveProductPricing(admin: AdminContext, data: ProductPricingData): Promise<void> {
  if (!CATALOGUE_SLUGS.has(data.productSlug)) {
    throw new Error(`Unknown catalogue product: ${data.productSlug}`)
  }
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(productPricing).where(eq(productPricing.productSlug, data.productSlug)).for("update")
    const before = existing ? toInput(existing) : builtInPricingInput(data.productSlug)
    const next = columns(data)
    await tx
      .insert(productPricing)
      .values({ productSlug: data.productSlug, ...next, updatedById: admin.user.id })
      .onConflictDoUpdate({
        target: productPricing.productSlug,
        set: { ...next, updatedById: admin.user.id, updatedAt: new Date() },
      })
    await recordAudit(tx, {
      actor: admin.actor,
      action: "product_pricing.updated",
      entityType: "product_pricing",
      entityId: data.productSlug,
      summary: `Price of "${data.productSlug}" changed from ${describe(before)} to ${describe(data)}`,
      metadata: {
        slug: data.productSlug,
        previous: { mode: before.pricingMode, amount: before.priceAmount, billingPeriod: before.billingPeriod, showPrice: before.showPrice, variants: before.variants.length },
        next: { mode: data.pricingMode, amount: data.priceAmount, billingPeriod: data.billingPeriod, showPrice: data.showPrice, variants: data.variants.length },
      },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.productPricing])
}

/** Restores one product to the verified built-in figure. */
export async function resetProductPricing(admin: AdminContext, slug: string): Promise<void> {
  if (!CATALOGUE_SLUGS.has(slug)) throw new Error(`Unknown catalogue product: ${slug}`)
  await saveProductPricing(admin, builtInPricingInput(slug))
}

/** Public read: every stored price, with verified built-ins filling the gaps. */
export async function readProductPricingMap(): Promise<ProductPricingMap> {
  const rows = await getDb().select().from(productPricing)
  const today = isoToday()
  const map: ProductPricingMap = { ...VERIFIED_PRODUCT_PRICING }
  for (const row of rows) map[row.productSlug] = toPublic(row, today)
  return map
}

/**
 * Authoritative prices for a set of slugs, read straight from the database.
 * Used by the cart and checkout so a total is never computed from a figure the
 * browser supplied.
 */
export async function readPricingForSlugs(slugs: string[]): Promise<ProductPricingMap> {
  const wanted = slugs.filter((slug) => CATALOGUE_SLUGS.has(slug))
  if (wanted.length === 0) return {}
  const rows = await getDb().select().from(productPricing).where(inArray(productPricing.productSlug, wanted))
  const map: ProductPricingMap = {}
  for (const slug of wanted) {
    const verified = VERIFIED_PRODUCT_PRICING[slug]
    if (verified) map[slug] = verified
  }
  const today = isoToday()
  for (const row of rows) map[row.productSlug] = toPublic(row, today)
  return map
}

/** Seed: writes the verified figures for products that have no row yet. */
export async function ensureProductPricingRows(executor: Executor = getDb()): Promise<number> {
  const existing = await executor.select({ slug: productPricing.productSlug }).from(productPricing)
  const known = new Set(existing.map((row) => row.slug))
  const missing = ALL_CATALOGUE_PRODUCTS.filter((product) => !known.has(product.slug))
  if (missing.length === 0) return 0
  await executor.insert(productPricing).values(
    missing.map((product) => ({ productSlug: product.slug, ...columns(builtInPricingInput(product.slug)) }))
  )
  return missing.length
}
