import "server-only"
import { asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm"
import { caseStudyInputSchema, caseStudyRequiredErrors, type CaseStudyData } from "@/lib/admin/validation/editorial"
import { changedFields, recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { adminUsers, caseStudies } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { assertImagesHaveAltText, likeTerm, rethrowSlugConflict, throwIfErrors, whereAll, type ListParams } from "./editorial-shared"
import { syncMediaUsages, type MediaReference } from "./media-service"
import { createRevision, getRevision } from "./revisions"

type CaseStudyRow = typeof caseStudies.$inferSelect

export interface PublishedCaseStudy extends CaseStudyData {
  slug: string
  redirectFrom: string[]
}

export function caseStudyToInput(row: CaseStudyRow): CaseStudyData {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    clientName: row.clientName,
    clientDisplayApproved: row.clientDisplayApproved,
    industry: row.industry,
    brief: row.brief,
    challenge: row.challenge,
    scopeOfWork: row.scopeOfWork,
    solution: row.solution,
    outcome: row.outcome,
    coverImageId: row.coverImageId,
    gallery: row.gallery,
    supportingLinks: row.supportingLinks,
  }
}

function columns(data: CaseStudyData) {
  const { id: _id, ...rest } = data
  void _id
  return rest
}

function references(row: CaseStudyRow): MediaReference[] {
  if (row.deletedAt) return []
  const label = `Case study › ${row.title}`
  const refs: MediaReference[] = []
  if (row.coverImageId) refs.push({ value: row.coverImageId, field: "cover", label })
  row.gallery.forEach((item, index) => refs.push({ value: item.mediaId, field: `gallery.${index}`, label }))
  const published = row.publishedData as Partial<PublishedCaseStudy> | null
  if (published?.coverImageId) refs.push({ value: published.coverImageId, field: "published.cover", label })
  published?.gallery?.forEach((item, index) => refs.push({ value: item.mediaId, field: `published.gallery.${index}`, label }))
  return refs
}

const syncMedia = (tx: Executor, row: CaseStudyRow) => syncMediaUsages(tx, "case_study", row.id, references(row))

export async function listCaseStudies(params: ListParams) {
  const db = getDb()
  const where = whereAll([
    isNull(caseStudies.deletedAt),
    params.q
      ? or(ilike(caseStudies.title, likeTerm(params.q)), ilike(caseStudies.industry, likeTerm(params.q)), ilike(caseStudies.clientName, likeTerm(params.q)))
      : undefined,
    params.status === "draft" || params.status === "published" || params.status === "archived" ? eq(caseStudies.status, params.status) : undefined,
  ])
  const order =
    params.sort === "title" ? [asc(caseStudies.title)] : params.sort === "updated" ? [desc(caseStudies.updatedAt)] : [asc(caseStudies.position), asc(caseStudies.title)]
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ row: caseStudies, updatedByName: adminUsers.name })
      .from(caseStudies)
      .leftJoin(adminUsers, eq(adminUsers.id, caseStudies.updatedById))
      .where(where)
      .orderBy(...order)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(caseStudies).where(where),
  ])
  return {
    total,
    items: rows.map(({ row, updatedByName }) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      industry: row.industry,
      clientName: row.clientName,
      status: row.status,
      coverImageId: row.coverImageId,
      hasUnpublishedChanges: row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt),
      updatedAt: row.updatedAt.toISOString(),
      updatedByName,
    })),
  }
}

export async function getCaseStudy(id: string) {
  const [row] = await getDb().select().from(caseStudies).where(eq(caseStudies.id, id))
  return row && !row.deletedAt ? row : null
}

export async function createCaseStudy(admin: AdminContext, input: CaseStudyData): Promise<string> {
  const data = caseStudyInputSchema.parse(input)
  try {
    return await getDb().transaction(async (tx) => {
      const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${caseStudies.position}), -1) + 1` }).from(caseStudies)
      const [row] = await tx.insert(caseStudies).values({ ...columns(data), position: next, createdById: admin.user.id, updatedById: admin.user.id }).returning()
      await syncMedia(tx, row)
      await recordAudit(tx, { actor: admin.actor, action: "case_study.created", entityType: "case_study", entityId: row.id, summary: `Created case study draft "${row.title}"` })
      return row.id
    })
  } catch (error) {
    rethrowSlugConflict(error, "case study")
  }
}

export async function updateCaseStudy(admin: AdminContext, id: string, input: CaseStudyData, expectedUpdatedAt?: string): Promise<void> {
  const data = caseStudyInputSchema.parse(input)
  try {
    await getDb().transaction(async (tx) => {
      const [existing] = await tx.select().from(caseStudies).where(eq(caseStudies.id, id)).for("update")
      if (!existing || existing.deletedAt) throw new ActionError("not_found", "This case study no longer exists.")
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new ActionError("conflict", "This case study was changed by someone else after you opened it. Reload to continue.")
      }
      const next = columns(data)
      const [row] = await tx.update(caseStudies).set({ ...next, updatedAt: new Date(), updatedById: admin.user.id }).where(eq(caseStudies.id, id)).returning()
      await syncMedia(tx, row)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "case_study.updated",
        entityType: "case_study",
        entityId: id,
        summary: `Saved draft of "${row.title}"`,
        metadata: { fields: changedFields(existing as unknown as Record<string, unknown>, next) },
      })
    })
  } catch (error) {
    rethrowSlugConflict(error, "case study")
  }
}

export async function publishCaseStudy(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(caseStudies).where(eq(caseStudies.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This case study no longer exists.")
    const data = caseStudyInputSchema.parse(caseStudyToInput(row))
    throwIfErrors(caseStudyRequiredErrors(data), "Complete the required fields before publishing.")
    throwIfErrors(await assertImagesHaveAltText(tx, [data.coverImageId, ...data.gallery.map((item) => item.mediaId)]), "Some images need attention before publishing.")
    const previous = row.publishedData as PublishedCaseStudy | null
    const slugChangedFrom = row.publishedSlug && row.publishedSlug !== data.slug ? row.publishedSlug : null
    const redirectFrom = [...new Set([...(previous?.redirectFrom ?? []), ...(slugChangedFrom ? [slugChangedFrom] : [])])].filter((slug) => slug !== data.slug)
    // A client is only named publicly with recorded permission.
    const snapshot: PublishedCaseStudy = { ...data, clientName: data.clientDisplayApproved ? data.clientName : "", redirectFrom }
    const now = new Date()
    const [updated] = await tx
      .update(caseStudies)
      .set({ status: "published", publishedSlug: data.slug, publishedData: snapshot as unknown as Record<string, unknown>, publishedAt: now, updatedAt: now, updatedById: admin.user.id })
      .where(eq(caseStudies.id, id))
      .returning()
    const revision = await createRevision(tx, {
      entityType: "case_study",
      entityId: id,
      kind: "publish",
      summary: `Published "${data.title}"`,
      snapshot: snapshot as unknown as Record<string, unknown>,
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await syncMedia(tx, updated)
    await recordAudit(tx, { actor: admin.actor, action: "case_study.published", entityType: "case_study", entityId: id, summary: `Published "${data.title}" (revision ${revision})` })
  })
  await invalidatePublicContent([CACHE_TAGS.caseStudies])
}

export async function unpublishCaseStudy(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(caseStudies).where(eq(caseStudies.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This case study no longer exists.")
    if (row.status !== "published") throw new ActionError("invalid", "This case study is not published.")
    const [updated] = await tx
      .update(caseStudies)
      .set({ status: "draft", publishedSlug: null, publishedData: null, updatedAt: new Date(), updatedById: admin.user.id })
      .where(eq(caseStudies.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, { actor: admin.actor, action: "case_study.unpublished", entityType: "case_study", entityId: id, summary: `Unpublished "${row.title}"` })
  })
  await invalidatePublicContent([CACHE_TAGS.caseStudies])
}

export async function deleteCaseStudy(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(caseStudies).where(eq(caseStudies.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This case study no longer exists.")
    const [updated] = await tx
      .update(caseStudies)
      .set({ status: "archived", publishedSlug: null, publishedData: null, deletedAt: new Date(), deletedById: admin.user.id, updatedAt: new Date() })
      .where(eq(caseStudies.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, { actor: admin.actor, action: "case_study.deleted", entityType: "case_study", entityId: id, summary: `Deleted case study "${row.title}"` })
  })
  await invalidatePublicContent([CACHE_TAGS.caseStudies])
}

export async function reorderCaseStudies(admin: AdminContext, ids: string[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const [position, id] of ids.entries()) await tx.update(caseStudies).set({ position }).where(eq(caseStudies.id, id))
    await recordAudit(tx, { actor: admin.actor, action: "case_study.reordered", entityType: "case_study", summary: `Reordered ${ids.length} case studies` })
  })
  await invalidatePublicContent([CACHE_TAGS.caseStudies])
}

export async function restoreCaseStudyRevision(admin: AdminContext, id: string, revisionId: string): Promise<void> {
  const revision = await getRevision(revisionId)
  if (!revision || revision.entityType !== "case_study" || revision.entityId !== id) throw new ActionError("not_found", "Revision not found.")
  const data = caseStudyInputSchema.parse({ ...(revision.snapshot as Record<string, unknown>), id })
  await updateCaseStudy(admin, id, data)
  await recordAudit(getDb(), { actor: admin.actor, action: "case_study.revision_restored", entityType: "case_study", entityId: id, summary: `Restored revision ${revision.revision} into the draft` })
}

function withId(row: { id: string; data: Record<string, unknown> | null }): PublishedCaseStudy | null {
  return row.data ? ({ ...(row.data as unknown as PublishedCaseStudy), id: row.id } as PublishedCaseStudy) : null
}

export async function readPublishedCaseStudies(): Promise<PublishedCaseStudy[]> {
  const rows = await getDb()
    .select({ id: caseStudies.id, data: caseStudies.publishedData })
    .from(caseStudies)
    .where(whereAll([eq(caseStudies.status, "published"), isNull(caseStudies.deletedAt)]))
    .orderBy(asc(caseStudies.position), asc(caseStudies.title))
  return rows.map(withId).filter((item): item is PublishedCaseStudy => item !== null)
}

export async function readCaseStudyForPreview(id: string): Promise<PublishedCaseStudy | null> {
  const row = await getCaseStudy(id)
  return row ? { ...caseStudyToInput(row), redirectFrom: [] } : null
}

export async function readPublishedCaseStudyBySlug(slug: string): Promise<PublishedCaseStudy | null> {
  const [row] = await getDb()
    .select({ id: caseStudies.id, data: caseStudies.publishedData })
    .from(caseStudies)
    .where(whereAll([eq(caseStudies.publishedSlug, slug), eq(caseStudies.status, "published"), isNull(caseStudies.deletedAt)]))
  return row ? withId(row) : null
}

export async function readCaseStudyDraftBySlug(slug: string): Promise<PublishedCaseStudy | null> {
  const [row] = await getDb().select().from(caseStudies).where(whereAll([eq(caseStudies.slug, slug), isNull(caseStudies.deletedAt)]))
  return row ? { ...caseStudyToInput(row), redirectFrom: [] } : null
}

export async function findCaseStudyRedirect(slug: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ slug: caseStudies.publishedSlug })
    .from(caseStudies)
    .where(whereAll([eq(caseStudies.status, "published"), isNull(caseStudies.deletedAt), sql`${caseStudies.publishedData}->'redirectFrom' ? ${slug}`]))
    .limit(1)
  return row?.slug ?? null
}
