import "server-only"
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { VERIFIED_PRODUCT_PRICING, pricingSourceNote } from "@/data/catalogue/product-pricing-source"
import type { ProductPricingData } from "@/lib/admin/validation/pricing"
import { EMPTY_CONFIGURATION, type ConfigurationMode } from "@/lib/pricing/configuration"
import { EMPTY_SUBSCRIPTION } from "@/lib/pricing/subscription"
import { formatRupees, isPricingExpired, isoToday } from "@/lib/pricing/format"
import type { PricingMode, ProductPricing, ProductPricingMap } from "@/lib/pricing/types"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { productPricing, products } from "../db/schema"
import { readAllConfigurations, readConfigurationsForSlugs } from "./product-configuration-service"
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
    taxRatePercent: row.taxRatePercent,
    taxInclusive: row.taxInclusive,
    variants: row.variants,
    subscription: row.subscription ?? EMPTY_SUBSCRIPTION,
    // The grid is attached by the reader below; on its own a row knows only
    // which mode it is in.
    configuration: { ...EMPTY_CONFIGURATION, mode: (row.configurationMode as ConfigurationMode) ?? "legacy" },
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
    taxRatePercent: row.taxRatePercent,
    taxInclusive: row.taxInclusive,
    pricingNotes: row.pricingNotes,
    variants: row.variants.map((variant) => ({ label: variant.label, amount: variant.amount, note: variant.note ?? "" })),
    subscription: row.subscription ?? EMPTY_SUBSCRIPTION,
    configurationMode: (row.configurationMode as ConfigurationMode) ?? "legacy",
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
    taxRatePercent: verified?.taxRatePercent ?? null,
    taxInclusive: verified?.taxInclusive ?? true,
    pricingNotes: pricingSourceNote(slug),
    variants: (verified?.variants ?? []).map((variant) => ({ label: variant.label, amount: variant.amount, note: variant.note ?? "" })),
    subscription: verified?.subscription ?? EMPTY_SUBSCRIPTION,
    configurationMode: "legacy",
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
    taxRatePercent: data.taxRatePercent,
    taxInclusive: data.taxInclusive,
    pricingNotes: data.pricingNotes,
    variants: data.variants.filter((variant) => variant.label !== "").map((variant) => ({ label: variant.label, amount: variant.amount, ...(variant.note ? { note: variant.note } : {}) })),
    subscription: data.subscription,
    configurationMode: data.configurationMode,
    showPrice: data.showPrice,
    validUntil: data.validUntil,
  }
}

/**
 * Human-readable price for the audit trail. Deliberately avoids the "From "
 * prefix, which reads badly inside "changed from … to …"; the term count says
 * the same thing without the collision.
 */
function describe(data: Pick<ProductPricingData, "pricingMode" | "priceAmount" | "billingPeriod" | "showPrice" | "variants">): string {
  if (!data.showPrice) return "hidden"
  if (data.pricingMode === "quote") return "Request a quote"
  if (data.pricingMode === "contact") return "Contact for pricing"
  if (data.priceAmount === null) return "no amount"
  const period = data.billingPeriod ? ` for ${data.billingPeriod}` : ""
  const terms = data.pricingMode === "from" && data.variants.length > 0 ? ` (lowest of ${data.variants.length} terms)` : ""
  return `${formatRupees(data.priceAmount)}${period}${terms}`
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
  const [row] = await getDb().select().from(productPricing).where(eq(productPricing.productSlug, slug))
  if (row) return { pricing: toInput(row), stored: true, updatedAt: row.updatedAt.toISOString() }

  // No stored row. A catalogue product falls back to its verified built-in
  // figure; a product an administrator created starts from a blank, quote-only
  // form rather than being refused outright.
  if (CATALOGUE_SLUGS.has(slug)) {
    return { pricing: builtInPricingInput(slug), stored: false, updatedAt: null }
  }
  const [product] = await getDb().select({ slug: products.slug }).from(products).where(eq(products.slug, slug))
  if (!product) return null
  return { pricing: blankPricingInput(slug), stored: false, updatedAt: null }
}

/**
 * Upsert one product's commercial information. The previous and new published
 * price are both written to the append-only audit trail; the internal note is
 * recorded only as a changed-field name, never as a value.
 */
export async function saveProductPricing(admin: AdminContext, data: ProductPricingData): Promise<void> {
  // The product must exist — in the verified catalogue or in the products
  // table. What is refused is a price for a slug nothing answers to, which
  // would sit in the pricing table forever with no product to apply to.
  if (!CATALOGUE_SLUGS.has(data.productSlug)) {
    const [product] = await getDb().select({ slug: products.slug }).from(products).where(eq(products.slug, data.productSlug))
    if (!product) throw new Error(`Unknown product: ${data.productSlug}`)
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

/**
 * A starting point for a product with no verified built-in figure.
 *
 * Quote-only and unpriced, which is the honest default: an administrator
 * decides what something costs, and a blank form cannot accidentally publish
 * a price of zero.
 */
function blankPricingInput(slug: string): ProductPricingData {
  return {
    productSlug: slug,
    pricingMode: "quote",
    priceAmount: null,
    currency: "INR",
    priceLabel: "",
    billingPeriod: "",
    taxDisplayText: "",
    taxRatePercent: null,
    taxInclusive: true,
    pricingNotes: "",
    variants: [],
    subscription: EMPTY_SUBSCRIPTION,
    configurationMode: "legacy",
    showPrice: true,
    validUntil: null,
  }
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

  // One query for every grid, rather than one per product.
  const modes = Object.fromEntries(rows.map((row) => [row.productSlug, (row.configurationMode as ConfigurationMode) ?? "legacy"]))
  const configurations = await readAllConfigurations(modes)
  for (const [slug, configuration] of Object.entries(configurations)) {
    if (map[slug]) map[slug] = { ...map[slug], configuration }
  }
  return map
}

/**
 * Authoritative prices for a set of slugs, read straight from the database.
 * Used by the cart and checkout so a total is never computed from a figure the
 * browser supplied.
 */
export async function readPricingForSlugs(slugs: string[]): Promise<ProductPricingMap> {
  const wanted = [...new Set(slugs.filter(Boolean))]
  if (wanted.length === 0) return {}

  // Every requested slug is looked up, not only those in the static catalogue.
  //
  // This used to filter against `CATALOGUE_SLUGS`, which meant a product an
  // administrator created had no resolvable price at all: the cart quoted it,
  // the checkout refused it, and nothing said why. The static catalogue is a
  // *fallback* for the verified seed data, not the list of what may be sold —
  // the `product_pricing` table is authoritative, and a slug with no row still
  // resolves to nothing, which is the correct answer rather than a silent one.
  const rows = await getDb().select().from(productPricing).where(inArray(productPricing.productSlug, wanted))
  const map: ProductPricingMap = {}
  for (const slug of wanted) {
    const verified = VERIFIED_PRODUCT_PRICING[slug]
    if (verified) map[slug] = verified
  }
  const today = isoToday()
  for (const row of rows) map[row.productSlug] = toPublic(row, today)

  const modes = Object.fromEntries(rows.map((row) => [row.productSlug, (row.configurationMode as ConfigurationMode) ?? "legacy"]))
  const configurations = await readConfigurationsForSlugs(wanted, modes)
  for (const [slug, configuration] of Object.entries(configurations)) {
    if (map[slug]) map[slug] = { ...map[slug], configuration }
  }
  return map
}

/**
 * Gives every priced product that has no rate of its own the business default.
 * A product an administrator has already configured is left alone, so this is
 * safe to run repeatedly.
 */
export async function applyDefaultTaxRate(admin: AdminContext, ratePercent: number, inclusive: boolean): Promise<number> {
  const db = getDb()
  const rows = await db
    .update(productPricing)
    .set({ taxRatePercent: ratePercent, taxInclusive: inclusive, updatedById: admin.user.id, updatedAt: new Date() })
    .where(and(isNull(productPricing.taxRatePercent), inArray(productPricing.pricingMode, ["fixed", "from"]), sql`${productPricing.priceAmount} IS NOT NULL`))
    .returning({ slug: productPricing.productSlug })

  if (rows.length > 0) {
    await recordAudit(db, {
      actor: admin.actor,
      action: "product_pricing.tax_rate_applied",
      entityType: "product_pricing",
      summary: `Applied the default ${ratePercent}% ${inclusive ? "inclusive" : "exclusive"} tax rate to ${rows.length} product(s) that had none`,
      metadata: { ratePercent, inclusive, count: rows.length },
    })
    await invalidatePublicContent([CACHE_TAGS.productPricing])
  }
  return rows.length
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
