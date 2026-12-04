import "server-only"
import { asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm"
import { serviceInputSchema, serviceRequiredErrors, type ServiceData } from "@/lib/admin/validation/editorial"
import { recordAudit, changedFields } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { adminUsers, services } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { assertImagesHaveAltText, likeTerm, rethrowSlugConflict, throwIfErrors, whereAll, type ListParams } from "./editorial-shared"
import { syncMediaUsages, type MediaReference } from "./media-service"
import { createRevision, getRevision } from "./revisions"

type ServiceRow = typeof services.$inferSelect

/** Shape stored in published_data and served to the public site. */
export interface PublishedService extends ServiceData {
  slug: string
  /** Earlier published slugs, permanently redirected to the current one. */
  redirectFrom: string[]
}

export function serviceToInput(row: ServiceRow): ServiceData {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: row.category,
    shortDescription: row.shortDescription,
    fullDescription: row.fullDescription,
    coverImageId: row.coverImageId,
    gallery: row.gallery,
    keyFeatures: row.keyFeatures,
    technicalScope: row.technicalScope,
    layout: row.layout as ServiceData["layout"],
    pricing: {
      pricingMode: row.pricingMode as ServiceData["pricing"]["pricingMode"],
      priceAmount: row.priceAmount,
      currency: "INR",
      priceLabel: row.priceLabel,
      billingPeriod: row.billingPeriod,
      taxDisplayText: row.taxDisplayText,
      taxRatePercent: row.taxRatePercent,
      taxInclusive: row.taxInclusive,
      pricingDescription: row.pricingDescription,
      showPrice: row.showPrice,
    },
  }
}

function columns(data: ServiceData) {
  return {
    title: data.title,
    slug: data.slug,
    category: data.category,
    shortDescription: data.shortDescription,
    fullDescription: data.fullDescription,
    coverImageId: data.coverImageId,
    gallery: data.gallery,
    keyFeatures: data.keyFeatures,
    technicalScope: data.technicalScope,
    layout: data.layout,
    pricingMode: data.pricing.pricingMode,
    // A quote has no amount: clearing it keeps the column honest.
    priceAmount: data.pricing.pricingMode === "quote" || data.pricing.pricingMode === "contact" ? null : data.pricing.priceAmount,
    currency: "INR",
    priceLabel: data.pricing.priceLabel,
    billingPeriod: data.pricing.billingPeriod,
    taxDisplayText: data.pricing.taxDisplayText,
    taxRatePercent: data.pricing.taxRatePercent,
    taxInclusive: data.pricing.taxInclusive,
    pricingDescription: data.pricing.pricingDescription,
    showPrice: data.pricing.showPrice,
  }
}

function references(row: Pick<ServiceRow, "coverImageId" | "gallery" | "publishedData" | "title">): MediaReference[] {
  const refs: MediaReference[] = []
  const label = `Service › ${row.title}`
  if (row.coverImageId) refs.push({ value: row.coverImageId, field: "cover", label })
  row.gallery.forEach((item, index) => refs.push({ value: item.mediaId, field: `gallery.${index}`, label }))
  const published = row.publishedData as Partial<PublishedService> | null
  if (published?.coverImageId) refs.push({ value: published.coverImageId, field: "published.cover", label })
  published?.gallery?.forEach((item, index) => refs.push({ value: item.mediaId, field: `published.gallery.${index}`, label }))
  return refs
}

async function syncMedia(tx: Executor, row: ServiceRow) {
  await syncMediaUsages(tx, "service", row.id, row.deletedAt ? [] : references(row))
}

export interface ServiceListItem {
  id: string
  title: string
  slug: string
  category: string
  status: ServiceRow["status"]
  position: number
  coverImageId: string | null
  hasUnpublishedChanges: boolean
  publishedAt: string | null
  updatedAt: string
  updatedByName: string | null
}

export async function listServices(params: ListParams): Promise<{ items: ServiceListItem[]; total: number }> {
  const db = getDb()
  const where = whereAll([
    isNull(services.deletedAt),
    params.q ? or(ilike(services.title, likeTerm(params.q)), ilike(services.slug, likeTerm(params.q)), ilike(services.category, likeTerm(params.q))) : undefined,
    params.status === "draft" || params.status === "published" || params.status === "archived" ? eq(services.status, params.status) : undefined,
  ])
  const order =
    params.sort === "title" ? [asc(services.title)] : params.sort === "updated" ? [desc(services.updatedAt)] : [asc(services.position), asc(services.title)]
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ row: services, updatedByName: adminUsers.name })
      .from(services)
      .leftJoin(adminUsers, eq(adminUsers.id, services.updatedById))
      .where(where)
      .orderBy(...order)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(services).where(where),
  ])
  return {
    total,
    items: rows.map(({ row, updatedByName }) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      category: row.category,
      status: row.status,
      position: row.position,
      coverImageId: row.coverImageId,
      hasUnpublishedChanges: row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt),
      publishedAt: row.publishedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
      updatedByName,
    })),
  }
}

export async function getService(id: string) {
  const [row] = await getDb().select().from(services).where(eq(services.id, id))
  if (!row || row.deletedAt) return null
  return row
}

export async function createService(admin: AdminContext, input: ServiceData): Promise<string> {
  const data = serviceInputSchema.parse(input)
  try {
    return await getDb().transaction(async (tx) => {
      const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${services.position}), -1) + 1` }).from(services)
      const [row] = await tx
        .insert(services)
        .values({ ...columns(data), position: next, status: "draft", createdById: admin.user.id, updatedById: admin.user.id })
        .returning()
      await syncMedia(tx, row)
      await recordAudit(tx, { actor: admin.actor, action: "service.created", entityType: "service", entityId: row.id, summary: `Created service draft "${row.title}"` })
      return row.id
    })
  } catch (error) {
    rethrowSlugConflict(error, "service")
  }
}

export async function updateService(admin: AdminContext, id: string, input: ServiceData, expectedUpdatedAt?: string): Promise<void> {
  const data = serviceInputSchema.parse(input)
  try {
    await getDb().transaction(async (tx) => {
      const [existing] = await tx.select().from(services).where(eq(services.id, id)).for("update")
      if (!existing || existing.deletedAt) throw new ActionError("not_found", "This service no longer exists.")
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new ActionError("conflict", "This service was changed by someone else after you opened it. Reload to continue.")
      }
      const next = columns(data)
      const [row] = await tx.update(services).set({ ...next, updatedAt: new Date(), updatedById: admin.user.id }).where(eq(services.id, id)).returning()
      await syncMedia(tx, row)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "service.updated",
        entityType: "service",
        entityId: id,
        summary: `Saved draft of "${row.title}"`,
        metadata: { fields: changedFields(existing as unknown as Record<string, unknown>, next) },
      })
    })
  } catch (error) {
    rethrowSlugConflict(error, "service")
  }
}

export async function publishService(admin: AdminContext, id: string): Promise<{ slugChangedFrom: string | null }> {
  const result = await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(services).where(eq(services.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This service no longer exists.")
    const data = serviceInputSchema.parse(serviceToInput(row))
    throwIfErrors(serviceRequiredErrors(data), "Complete the required fields before publishing.")
    throwIfErrors(await assertImagesHaveAltText(tx, [data.coverImageId, ...data.gallery.map((item) => item.mediaId)]), "Some images need attention before publishing.")

    const previous = row.publishedData as PublishedService | null
    const slugChangedFrom = row.publishedSlug && row.publishedSlug !== data.slug ? row.publishedSlug : null
    const redirectFrom = [...new Set([...(previous?.redirectFrom ?? []), ...(slugChangedFrom ? [slugChangedFrom] : [])])].filter((slug) => slug !== data.slug)
    const snapshot: PublishedService = { ...data, slug: data.slug, redirectFrom }
    const now = new Date()
    const [updated] = await tx
      .update(services)
      .set({ status: "published", publishedSlug: data.slug, publishedData: snapshot as unknown as Record<string, unknown>, publishedAt: now, updatedAt: now, updatedById: admin.user.id })
      .where(eq(services.id, id))
      .returning()
    const revision = await createRevision(tx, {
      entityType: "service",
      entityId: id,
      kind: "publish",
      summary: `Published "${data.title}"`,
      snapshot: snapshot as unknown as Record<string, unknown>,
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "service.published",
      entityType: "service",
      entityId: id,
      summary: `Published "${data.title}" (revision ${revision})${slugChangedFrom ? `; /services/${slugChangedFrom} now redirects` : ""}`,
    })
    return { slugChangedFrom }
  })
  await invalidatePublicContent([CACHE_TAGS.services])
  return result
}

export async function unpublishService(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(services).where(eq(services.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This service no longer exists.")
    if (row.status !== "published") throw new ActionError("invalid", "This service is not published.")
    const [updated] = await tx
      .update(services)
      .set({ status: "draft", publishedSlug: null, publishedData: null, updatedAt: new Date(), updatedById: admin.user.id })
      .where(eq(services.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, { actor: admin.actor, action: "service.unpublished", entityType: "service", entityId: id, summary: `Unpublished "${row.title}"; /services/${row.publishedSlug} is no longer public` })
  })
  await invalidatePublicContent([CACHE_TAGS.services])
}

/** Soft delete: the record and its history are kept; the public page is withdrawn. */
export async function deleteService(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(services).where(eq(services.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This service no longer exists.")
    const [updated] = await tx
      .update(services)
      .set({ status: "archived", publishedSlug: null, publishedData: null, deletedAt: new Date(), deletedById: admin.user.id, updatedAt: new Date(), updatedById: admin.user.id })
      .where(eq(services.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "service.deleted",
      entityType: "service",
      entityId: id,
      summary: `Deleted service "${row.title}"${row.publishedSlug ? ` (was public at /services/${row.publishedSlug})` : ""}`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.services])
}

export async function reorderServices(admin: AdminContext, ids: string[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(services).set({ position }).where(eq(services.id, id))
    }
    await recordAudit(tx, { actor: admin.actor, action: "service.reordered", entityType: "service", summary: `Reordered ${ids.length} services` })
  })
  await invalidatePublicContent([CACHE_TAGS.services])
}

export async function restoreServiceRevision(admin: AdminContext, id: string, revisionId: string): Promise<void> {
  const revision = await getRevision(revisionId)
  if (!revision || revision.entityType !== "service" || revision.entityId !== id) throw new ActionError("not_found", "Revision not found.")
  const data = serviceInputSchema.parse({ ...(revision.snapshot as Record<string, unknown>), id })
  await updateService(admin, id, data)
  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "service.revision_restored",
    entityType: "service",
    entityId: id,
    summary: `Restored revision ${revision.revision} of "${data.title}" into the draft`,
  })
}

/** Public reads ───────────────────────────────────────────────────────────── */

/** The row id is attached from the table, so every snapshot carries it (SEO lookups key on it). */
function withId(row: { id: string; data: Record<string, unknown> | null }): PublishedService | null {
  return row.data ? ({ ...(row.data as unknown as PublishedService), id: row.id } as PublishedService) : null
}

export async function readPublishedServices(): Promise<PublishedService[]> {
  const rows = await getDb()
    .select({ id: services.id, data: services.publishedData })
    .from(services)
    .where(whereAll([eq(services.status, "published"), isNull(services.deletedAt)]))
    .orderBy(asc(services.position), asc(services.title))
  return rows.map(withId).filter((item): item is PublishedService => item !== null)
}

export async function readServiceForPreview(id: string): Promise<PublishedService | null> {
  const row = await getService(id)
  if (!row) return null
  return { ...serviceToInput(row), slug: row.slug, redirectFrom: [] }
}

export async function readPublishedServiceBySlug(slug: string): Promise<PublishedService | null> {
  const [row] = await getDb()
    .select({ id: services.id, data: services.publishedData })
    .from(services)
    .where(whereAll([eq(services.publishedSlug, slug), eq(services.status, "published"), isNull(services.deletedAt)]))
  return row ? withId(row) : null
}

/** Draft lookup for authenticated preview only. */
export async function readServiceDraftBySlug(slug: string): Promise<PublishedService | null> {
  const [row] = await getDb().select().from(services).where(whereAll([eq(services.slug, slug), isNull(services.deletedAt)]))
  return row ? { ...serviceToInput(row), slug: row.slug, redirectFrom: [] } : null
}

/** Current slug for a slug that was published earlier (permanent redirect target). */
export async function findServiceRedirect(slug: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ slug: services.publishedSlug })
    .from(services)
    .where(whereAll([eq(services.status, "published"), isNull(services.deletedAt), sql`${services.publishedData}->'redirectFrom' ? ${slug}`]))
    .limit(1)
  return row?.slug ?? null
}
