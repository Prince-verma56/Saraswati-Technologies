import "server-only"
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { PRODUCT_IMAGES } from "@/data/catalogue/product-images"
import {
  DEFAULT_PRODUCT_INPUT,
  type FulfilmentStatus,
  type ProductBadge,
  type ProductFilters,
  type ProductInput,
  type ProductSort,
  type ProductStatus,
  type ProductType,
} from "@/lib/admin/validation/product"
import { slugify } from "@/lib/admin/validation/editorial"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { productImages, productPricing, products } from "../db/schema"
import { ActionError, isUniqueViolation } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { likeTerm, whereAll } from "./editorial-shared"
import { getMediaSummaries } from "./media-service"

type ProductRow = typeof products.$inferSelect
type ImageRow = typeof productImages.$inferSelect

/**
 * Catalogue product identity.
 *
 * Products used to exist only in `data/catalogue/products-data.ts`, a dataset
 * where every record carries the place on the company's own site where it was
 * observed. `ensureProductRows()` promotes those records into this table once,
 * keeping that provenance, so the administrator edits the verified catalogue
 * rather than a new one invented beside it.
 *
 * The commercial layer is not touched here. `product_pricing` keys on the slug
 * and keeps its own service, its own `pricing.edit` permission and its own
 * audit action; this service only keeps the two in step when a slug changes.
 */

// ── Shapes ──────────────────────────────────────────────────────────────────

export interface ProductListItem {
  id: string
  slug: string
  sku: string | null
  title: string
  category: string
  deployment: string
  status: ProductStatus
  fulfilmentStatus: FulfilmentStatus
  badge: ProductBadge
  featured: boolean
  showInCatalogue: boolean
  showOnHomepage: boolean
  primaryImage: string
  displayOrder: number
  updatedAt: string
  /** Whole rupees from `product_pricing`, or null when the product is on quote. */
  priceAmount: number | null
  pricingMode: string
  priceLabel: string
  billingPeriod: string
}

export interface ProductListResult {
  items: ProductListItem[]
  total: number
  counts: {
    all: number
    draft: number
    published: number
    archived: number
    featured: number
  }
}

export interface ProductDetail {
  id: string
  input: ProductInput
  provenance: string
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  /** True when an order already references this slug: restricts rename and delete. */
  hasOrders: boolean
}

// ── Row mapping ─────────────────────────────────────────────────────────────

function toInput(row: ProductRow, gallery: ImageRow[]): ProductInput {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    sku: row.sku ?? "",
    subtitle: row.subtitle,
    shortDescription: row.shortDescription,
    fullDescription: row.fullDescription,
    category: row.category,
    deployment: row.deployment,
    productType: row.productType as ProductType,
    brand: row.brand,
    status: row.status as ProductStatus,
    primaryImage: row.primaryImage === "" ? null : row.primaryImage,
    gallery: gallery
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((image) => ({ mediaRef: image.mediaRef, altText: image.altText })),
    fulfilmentStatus: row.fulfilmentStatus as FulfilmentStatus,
    deliveryEstimate: row.deliveryEstimate,
    features: row.features,
    specifications: Object.entries(row.specifications).map(([label, value]) => ({ label, value })),
    requirements: row.requirements,
    tags: row.tags,
    licenceType: row.licenceType,
    accessDuration: row.accessDuration,
    featured: row.featured,
    showOnHomepage: row.showOnHomepage,
    showInCatalogue: row.showInCatalogue,
    badge: row.badge as ProductBadge,
    displayOrder: row.displayOrder,
    relatedSlugs: row.relatedSlugs,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImage: row.seoImage === "" ? null : row.seoImage,
    seoNoIndex: row.seoNoIndex,
    canonicalPath: row.canonicalPath,
  }
}

/** Form values → column values. Specification rows collapse into one object. */
function toColumns(data: ProductInput) {
  const specifications: Record<string, string> = {}
  for (const row of data.specifications) {
    if (row.label !== "") specifications[row.label] = row.value
  }
  return {
    slug: data.slug,
    sku: data.sku === "" ? null : data.sku,
    title: data.title,
    subtitle: data.subtitle,
    shortDescription: data.shortDescription,
    fullDescription: data.fullDescription,
    category: data.category,
    deployment: data.deployment,
    productType: data.productType,
    brand: data.brand,
    status: data.status,
    fulfilmentStatus: data.fulfilmentStatus,
    deliveryEstimate: data.deliveryEstimate,
    features: data.features,
    specifications,
    requirements: data.requirements,
    tags: data.tags,
    licenceType: data.licenceType,
    accessDuration: data.accessDuration,
    primaryImage: data.primaryImage ?? "",
    featured: data.featured,
    showOnHomepage: data.showOnHomepage,
    showInCatalogue: data.showInCatalogue,
    badge: data.badge,
    displayOrder: data.displayOrder,
    relatedSlugs: data.relatedSlugs,
    seoTitle: data.seoTitle,
    seoDescription: data.seoDescription,
    seoImage: data.seoImage ?? "",
    seoNoIndex: data.seoNoIndex,
    canonicalPath: data.canonicalPath,
  }
}

// ── Reads ───────────────────────────────────────────────────────────────────

function filterConditions(filters: Partial<ProductFilters>): SQL | undefined {
  const conditions: (SQL | undefined)[] = []
  if (filters.q) {
    const term = likeTerm(filters.q)
    conditions.push(or(ilike(products.title, term), ilike(products.slug, term), ilike(products.sku, term))!)
  }
  if (filters.category) conditions.push(eq(products.category, filters.category))
  if (filters.deployment) conditions.push(eq(products.deployment, filters.deployment))
  if (filters.status) conditions.push(eq(products.status, filters.status))
  if (filters.fulfilment) conditions.push(eq(products.fulfilmentStatus, filters.fulfilment))
  if (filters.featured) conditions.push(eq(products.featured, true))
  // Archived products are hidden unless asked for by name, so the default list
  // is what the catalogue actually offers.
  if (!filters.status) conditions.push(isNull(products.archivedAt))
  return whereAll(conditions)
}

function orderFor(sort: ProductSort | undefined) {
  switch (sort) {
    case "newest":
      return [desc(products.createdAt)]
    case "name-asc":
      return [asc(products.title)]
    case "name-desc":
      return [desc(products.title)]
    // Price lives in another table; `NULLS LAST` keeps on-quote products at the
    // end of both directions rather than leading the ascending list.
    case "price-asc":
      return [sql`${productPricing.priceAmount} ASC NULLS LAST`, asc(products.title)]
    case "price-desc":
      return [sql`${productPricing.priceAmount} DESC NULLS LAST`, asc(products.title)]
    default:
      return [desc(products.updatedAt)]
  }
}

/**
 * One page of products with their published price. The join is left so a
 * product that has no pricing row yet still appears, marked "on quote".
 */
export async function listProducts(
  filters: Partial<ProductFilters>,
  page: number,
  pageSize: number
): Promise<ProductListResult> {
  const db = getDb()
  const where = filterConditions(filters)

  const [rows, [totals], statusCounts] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        sku: products.sku,
        title: products.title,
        category: products.category,
        deployment: products.deployment,
        status: products.status,
        fulfilmentStatus: products.fulfilmentStatus,
        badge: products.badge,
        featured: products.featured,
        showInCatalogue: products.showInCatalogue,
        showOnHomepage: products.showOnHomepage,
        primaryImage: products.primaryImage,
        displayOrder: products.displayOrder,
        updatedAt: products.updatedAt,
        priceAmount: productPricing.priceAmount,
        pricingMode: productPricing.pricingMode,
        priceLabel: productPricing.priceLabel,
        billingPeriod: productPricing.billingPeriod,
        showPrice: productPricing.showPrice,
      })
      .from(products)
      .leftJoin(productPricing, eq(productPricing.productSlug, products.slug))
      .where(where)
      .orderBy(...orderFor(filters.sort))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(products).leftJoin(productPricing, eq(productPricing.productSlug, products.slug)).where(where),
    db.select({ status: products.status, value: count() }).from(products).groupBy(products.status),
  ])

  const [featuredRow] = await db
    .select({ value: count() })
    .from(products)
    .where(and(eq(products.featured, true), isNull(products.archivedAt)))

  const byStatus = Object.fromEntries(statusCounts.map((row) => [row.status, row.value])) as Partial<Record<ProductStatus, number>>

  return {
    total: totals.total,
    counts: {
      all: (byStatus.draft ?? 0) + (byStatus.published ?? 0),
      draft: byStatus.draft ?? 0,
      published: byStatus.published ?? 0,
      archived: byStatus.archived ?? 0,
      featured: featuredRow?.value ?? 0,
    },
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      sku: row.sku,
      title: row.title,
      category: row.category,
      deployment: row.deployment,
      status: row.status as ProductStatus,
      fulfilmentStatus: row.fulfilmentStatus as FulfilmentStatus,
      badge: row.badge as ProductBadge,
      featured: row.featured,
      showInCatalogue: row.showInCatalogue,
      showOnHomepage: row.showOnHomepage,
      primaryImage: row.primaryImage,
      displayOrder: row.displayOrder,
      updatedAt: row.updatedAt.toISOString(),
      // A withdrawn price must not be shown as an amount anywhere, admin included.
      priceAmount: row.showPrice === false ? null : row.priceAmount,
      pricingMode: row.pricingMode ?? "quote",
      priceLabel: row.priceLabel ?? "",
      billingPeriod: row.billingPeriod ?? "",
    })),
  }
}

export async function getProduct(id: string): Promise<ProductDetail | null> {
  const db = getDb()
  const [row] = await db.select().from(products).where(eq(products.id, id))
  if (!row) return null
  const [gallery, hasOrders] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.position)),
    slugHasOrders(db, row.slug),
  ])
  return {
    id: row.id,
    input: toInput(row, gallery),
    provenance: row.provenance,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    hasOrders,
  }
}

export interface ResolvedProductImage {
  url: string
  alt: string
  /** SVGs must not be passed through the image optimiser. */
  unoptimized: boolean
}

/**
 * Turns the admin's stored image references into something renderable.
 *
 * A reference is either a media library UUID or a verified `/public` path, the
 * same convention page content uses. This is the admin-side counterpart of
 * `resolveImages()`; it deliberately does not go through the public cache,
 * because an administrator must see a change the moment it is saved.
 */
export async function resolveProductImages(refs: (string | null | undefined)[]): Promise<Record<string, ResolvedProductImage>> {
  const unique = [...new Set(refs.filter((ref): ref is string => Boolean(ref)))]
  const output: Record<string, ResolvedProductImage> = {}
  for (const ref of unique) {
    if (ref.startsWith("/")) output[ref] = { url: ref, alt: "", unoptimized: ref.endsWith(".svg") }
  }
  const assets = await getMediaSummaries(unique)
  for (const [id, asset] of assets) {
    output[id] = { url: asset.url, alt: asset.altText, unoptimized: asset.mimeType === "image/svg+xml" }
  }
  return output
}

/** Slug/title pairs for the related-products picker. */
export async function listProductOptions(): Promise<{ slug: string; title: string }[]> {
  return getDb()
    .select({ slug: products.slug, title: products.title })
    .from(products)
    .where(isNull(products.archivedAt))
    .orderBy(asc(products.title))
}

/**
 * Order history by slug.
 *
 * `order_items` will deliberately have no foreign key to `products` — a line is
 * an immutable snapshot — so this is the only link between the two, and it is
 * what stops a product being renamed or deleted out from under an invoice.
 *
 * The orders table lands in a later migration, so its existence is checked in
 * a separate statement first: PostgreSQL plans a whole statement before running
 * it, so a reference to a missing table fails even inside an untaken branch.
 * This keeps the guard correct both before and after that migration.
 */
async function slugHasOrders(executor: Executor, slug: string): Promise<boolean> {
  const present = await executor.execute<{ exists: boolean }>(sql`SELECT to_regclass('public.order_items') IS NOT NULL AS exists`)
  if (present.rows[0]?.exists !== true) return false
  const result = await executor.execute<{ found: boolean }>(sql`SELECT EXISTS (SELECT 1 FROM order_items WHERE product_slug = ${slug}) AS found`)
  return result.rows[0]?.found === true
}

// ── Writes ──────────────────────────────────────────────────────────────────

/** Rewrites the gallery rows for a product. Positions are reassigned densely. */
async function writeGallery(tx: Executor, productId: string, gallery: ProductInput["gallery"]): Promise<void> {
  await tx.delete(productImages).where(eq(productImages.productId, productId))
  if (gallery.length === 0) return
  await tx.insert(productImages).values(
    gallery.map((image, index) => ({
      productId,
      mediaRef: image.mediaRef,
      altText: image.altText,
      position: index,
    }))
  )
}

function describeStatus(status: ProductStatus): string {
  return status === "published" ? "published" : status === "archived" ? "archived" : "a draft"
}

export async function createProduct(admin: AdminContext, data: ProductInput): Promise<string> {
  const columns = toColumns(data)
  const id = await getDb()
    .transaction(async (tx) => {
      const [row] = await tx
        .insert(products)
        .values({
          ...columns,
          publishedAt: data.status === "published" ? new Date() : null,
          createdById: admin.user.id,
          updatedById: admin.user.id,
        })
        .returning({ id: products.id })

      await writeGallery(tx, row.id, data.gallery)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "product.created",
        entityType: "product",
        entityId: row.id,
        summary: `Created "${data.title}" as ${describeStatus(data.status)}`,
        metadata: { slug: data.slug, category: data.category, status: data.status },
      })
      return row.id
    })
    .catch((error) => {
      throw slugOrSkuConflict(error)
    })

  await invalidatePublicContent([CACHE_TAGS.products])
  return id
}

export async function updateProduct(admin: AdminContext, id: string, data: ProductInput): Promise<void> {
  const columns = toColumns(data)
  await getDb()
    .transaction(async (tx) => {
      const [existing] = await tx.select().from(products).where(eq(products.id, id)).for("update")
      if (!existing) throw new ActionError("not_found", "This product no longer exists.")

      // A slug is the join key to pricing and the identifier inside every order
      // snapshot. Once an order exists it is frozen.
      if (existing.slug !== data.slug) {
        if (await slugHasOrders(tx, existing.slug)) {
          throw new ActionError("conflict", "This product has order history, so its web address cannot be changed.", {
            slug: ["Orders reference this address. Archive the product instead of renaming it."],
          })
        }
        await tx.update(productPricing).set({ productSlug: data.slug, updatedAt: new Date() }).where(eq(productPricing.productSlug, existing.slug))
      }

      const becamePublished = existing.status !== "published" && data.status === "published"
      await tx
        .update(products)
        .set({
          ...columns,
          publishedAt: becamePublished ? new Date() : existing.publishedAt,
          archivedAt: data.status === "archived" ? existing.archivedAt ?? new Date() : null,
          updatedById: admin.user.id,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))

      await writeGallery(tx, id, data.gallery)

      const changed = changedProductFields(existing, columns)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "product.updated",
        entityType: "product",
        entityId: id,
        summary:
          existing.status === data.status
            ? `Updated "${data.title}": ${changed.join(", ") || "no changes"}`
            : `Updated "${data.title}" and set it to ${describeStatus(data.status)}`,
        metadata: { slug: data.slug, fields: changed, previousStatus: existing.status, status: data.status },
      })
    })
    .catch((error) => {
      throw slugOrSkuConflict(error)
    })

  await invalidatePublicContent([CACHE_TAGS.products, CACHE_TAGS.productPricing])
}

/** Field names only — values are never copied into the audit trail. */
function changedProductFields(before: ProductRow, after: ReturnType<typeof toColumns>): string[] {
  return Object.keys(after).filter((key) => {
    const previous = (before as unknown as Record<string, unknown>)[key]
    const next = (after as unknown as Record<string, unknown>)[key]
    return JSON.stringify(previous ?? null) !== JSON.stringify(next ?? null)
  })
}

function slugOrSkuConflict(error: unknown): unknown {
  if (isUniqueViolation(error, "products_slug_unique")) {
    return new ActionError("conflict", "Another product already uses this web address.", { slug: ["This address is already in use."] })
  }
  if (isUniqueViolation(error, "products_sku_unique")) {
    return new ActionError("conflict", "Another product already uses this SKU.", { sku: ["This SKU is already in use."] })
  }
  return error
}

/** Publish / unpublish / archive from the list, without opening the editor. */
export async function setProductStatus(admin: AdminContext, id: string, status: ProductStatus): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(products).where(eq(products.id, id)).for("update")
    if (!existing) throw new ActionError("not_found", "This product no longer exists.")
    if (existing.status === status) return

    if (status === "published") {
      // The same bar the editor applies, enforced again here so the quick
      // action cannot publish a product the form would have refused.
      if (existing.shortDescription.trim() === "") {
        throw new ActionError("invalid", "Add a short description before publishing this product.")
      }
      if (existing.primaryImage === "") {
        throw new ActionError("invalid", "Add a main image before publishing this product.")
      }
    }

    await tx
      .update(products)
      .set({
        status,
        publishedAt: status === "published" ? existing.publishedAt ?? new Date() : existing.publishedAt,
        archivedAt: status === "archived" ? new Date() : null,
        updatedById: admin.user.id,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))

    await recordAudit(tx, {
      actor: admin.actor,
      action: `product.${status === "published" ? "published" : status === "archived" ? "archived" : "unpublished"}`,
      entityType: "product",
      entityId: id,
      summary: `"${existing.title}" is now ${describeStatus(status)}`,
      metadata: { slug: existing.slug, from: existing.status, to: status },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.products])
}

/**
 * Copies a product as a draft. The slug gets a `-copy` suffix (numbered if
 * taken) and the SKU is cleared, because a SKU identifies one product and
 * duplicating it would make two rows claim the same stock identifier.
 */
export async function duplicateProduct(admin: AdminContext, id: string): Promise<string> {
  const newId = await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(products).where(eq(products.id, id))
    if (!existing) throw new ActionError("not_found", "This product no longer exists.")

    const taken = new Set(
      (await tx.select({ slug: products.slug }).from(products).where(ilike(products.slug, `${existing.slug}-copy%`))).map((row) => row.slug)
    )
    let slug = `${existing.slug}-copy`
    for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${existing.slug}-copy-${suffix}`

    // Identity fields are listed rather than spread: a copy must not inherit
    // the original's id, timestamps, or its `provenance` — the record of where
    // that product was observed on the live site does not describe this one.
    const [row] = await tx
      .insert(products)
      .values({
        slug: slugify(slug),
        sku: null,
        title: `${existing.title} (copy)`.slice(0, 200),
        subtitle: existing.subtitle,
        shortDescription: existing.shortDescription,
        fullDescription: existing.fullDescription,
        category: existing.category,
        deployment: existing.deployment,
        productType: existing.productType,
        brand: existing.brand,
        status: "draft",
        fulfilmentStatus: existing.fulfilmentStatus,
        deliveryEstimate: existing.deliveryEstimate,
        features: existing.features,
        specifications: existing.specifications,
        requirements: existing.requirements,
        tags: existing.tags,
        licenceType: existing.licenceType,
        accessDuration: existing.accessDuration,
        primaryImage: existing.primaryImage,
        featured: false,
        showOnHomepage: false,
        showInCatalogue: existing.showInCatalogue,
        badge: existing.badge,
        displayOrder: existing.displayOrder,
        relatedSlugs: existing.relatedSlugs,
        seoTitle: existing.seoTitle,
        seoDescription: existing.seoDescription,
        seoImage: existing.seoImage,
        seoNoIndex: existing.seoNoIndex,
        canonicalPath: "",
        provenance: "",
        createdById: admin.user.id,
        updatedById: admin.user.id,
      })
      .returning({ id: products.id })

    const gallery = await tx.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.position))
    if (gallery.length > 0) {
      await tx.insert(productImages).values(
        gallery.map((image, index) => ({ productId: row.id, mediaRef: image.mediaRef, altText: image.altText, position: index }))
      )
    }

    await recordAudit(tx, {
      actor: admin.actor,
      action: "product.duplicated",
      entityType: "product",
      entityId: row.id,
      summary: `Duplicated "${existing.title}" as a draft`,
      metadata: { sourceSlug: existing.slug, slug },
    })
    return row.id
  })

  await invalidatePublicContent([CACHE_TAGS.products])
  return newId
}

/**
 * Permanent removal. Refused once an order references the slug: an order's
 * line is a snapshot, but the catalogue entry behind it is still the thing a
 * reader of that order will look for. Those products are archived instead.
 */
export async function deleteProduct(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(products).where(eq(products.id, id)).for("update")
    if (!existing) throw new ActionError("not_found", "This product no longer exists.")
    if (await slugHasOrders(tx, existing.slug)) {
      throw new ActionError("conflict", `"${existing.title}" has order history and cannot be deleted. Archive it instead — it will disappear from the website but stay readable on past orders.`)
    }

    // Gallery rows cascade; usage rows must go explicitly so the RESTRICT
    // foreign key on media assets stops holding this product's images.
    await tx.execute(sql`DELETE FROM media_usages WHERE entity_type = 'product' AND entity_id = ${id}`)
    await tx.delete(products).where(eq(products.id, id))

    await recordAudit(tx, {
      actor: admin.actor,
      action: "product.deleted",
      entityType: "product",
      entityId: id,
      summary: `Permanently deleted "${existing.title}"`,
      metadata: { slug: existing.slug, category: existing.category },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.products])
}

/** Catalogue ordering, saved as one batch from the reorder dialog. */
export async function reorderProducts(admin: AdminContext, order: { id: string; displayOrder: number }[]): Promise<void> {
  if (order.length === 0) return
  await getDb().transaction(async (tx) => {
    for (const entry of order) {
      await tx.update(products).set({ displayOrder: entry.displayOrder, updatedAt: new Date() }).where(eq(products.id, entry.id))
    }
    await recordAudit(tx, {
      actor: admin.actor,
      action: "product.reordered",
      entityType: "product",
      summary: `Changed the catalogue order of ${order.length} product(s)`,
      metadata: { count: order.length },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.products])
}

// ── Public reads ────────────────────────────────────────────────────────────

export interface PublicProduct {
  id: string
  slug: string
  title: string
  subtitle: string
  shortDescription: string
  fullDescription: string
  category: string
  deployment: string
  primaryImage: string
  gallery: { mediaRef: string; altText: string }[]
  features: string[]
  specifications: Record<string, string>
  requirements: string[]
  badge: ProductBadge
  featured: boolean
  fulfilmentStatus: FulfilmentStatus
  deliveryEstimate: string
  sku: string | null
  relatedSlugs: string[]
  seoTitle: string
  seoDescription: string
  seoImage: string
  seoNoIndex: boolean
  canonicalPath: string
}

function toPublic(row: ProductRow, gallery: ImageRow[]): PublicProduct {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    shortDescription: row.shortDescription,
    fullDescription: row.fullDescription,
    category: row.category,
    deployment: row.deployment,
    primaryImage: row.primaryImage,
    gallery: gallery.sort((a, b) => a.position - b.position).map((image) => ({ mediaRef: image.mediaRef, altText: image.altText })),
    features: row.features,
    specifications: row.specifications,
    requirements: row.requirements,
    badge: row.badge as ProductBadge,
    featured: row.featured,
    fulfilmentStatus: row.fulfilmentStatus as FulfilmentStatus,
    deliveryEstimate: row.deliveryEstimate,
    sku: row.sku,
    relatedSlugs: row.relatedSlugs,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImage: row.seoImage,
    seoNoIndex: row.seoNoIndex,
    canonicalPath: row.canonicalPath,
  }
}

/** Every product the public catalogue may show, in display order. */
export async function readPublishedProducts(): Promise<PublicProduct[]> {
  const db = getDb()
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.status, "published"), eq(products.showInCatalogue, true), isNull(products.archivedAt)))
    .orderBy(asc(products.displayOrder), asc(products.title))
  if (rows.length === 0) return []
  const gallery = await db
    .select()
    .from(productImages)
    .where(inArray(productImages.productId, rows.map((row) => row.id)))
  const byProduct = new Map<string, ImageRow[]>()
  for (const image of gallery) {
    const list = byProduct.get(image.productId) ?? []
    list.push(image)
    byProduct.set(image.productId, list)
  }
  return rows.map((row) => toPublic(row, byProduct.get(row.id) ?? []))
}

export async function readPublishedProduct(slug: string): Promise<PublicProduct | null> {
  const db = getDb()
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.slug, slug), eq(products.status, "published"), isNull(products.archivedAt)))
  if (!row) return null
  const gallery = await db.select().from(productImages).where(eq(productImages.productId, row.id))
  return toPublic(row, gallery)
}

// ── Seed ────────────────────────────────────────────────────────────────────

/**
 * Promotes the verified catalogue dataset into rows, once.
 *
 * `sourceAppearance` becomes `provenance`, so the record of where each product
 * was observed on the company's own site survives the move. Products already in
 * the table are left untouched, which makes this safe to run on every seed.
 */
export async function ensureProductRows(executor: Executor = getDb()): Promise<number> {
  const existing = await executor.select({ slug: products.slug }).from(products)
  const known = new Set(existing.map((row) => row.slug))
  const missing = ALL_CATALOGUE_PRODUCTS.filter((product) => !known.has(product.slug))
  if (missing.length === 0) return 0

  await executor.insert(products).values(
    missing.map((product, index) => ({
      slug: product.slug,
      title: product.title,
      subtitle: "",
      shortDescription: product.shortDescription,
      category: product.category,
      deployment: product.deployment,
      // The catalogue is live on the company's site, so these land published.
      status: "published" as const,
      fulfilmentStatus: DEFAULT_PRODUCT_INPUT.fulfilmentStatus,
      featured: product.featured,
      showInCatalogue: true,
      // The approved illustration for this slug, from the reviewed asset list
      // the public cards already render. Without this the admin would show
      // "no image" for products the website is displaying artwork for.
      primaryImage: product.image ?? product.visualUrl ?? PRODUCT_IMAGES[product.slug] ?? "",
      displayOrder: index,
      provenance: product.sourceAppearance,
      publishedAt: new Date(),
    }))
  )
  return missing.length
}

/** True when the catalogue has been promoted; public readers fall back if not. */
export async function hasProductRows(): Promise<boolean> {
  const [row] = await getDb().select({ value: count() }).from(products).limit(1)
  return (row?.value ?? 0) > 0
}
