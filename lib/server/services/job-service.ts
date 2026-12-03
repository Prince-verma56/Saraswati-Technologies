import "server-only"
import { and, asc, count, desc, eq, gte, ilike, isNull, or, sql } from "drizzle-orm"
import { jobInputSchema, jobRequiredErrors, type JobData } from "@/lib/admin/validation/editorial"
import { changedFields, recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb } from "../db/client"
import { adminUsers, jobListings } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { likeTerm, rethrowSlugConflict, throwIfErrors, todayIso, whereAll, type ListParams } from "./editorial-shared"
import { createRevision } from "./revisions"

type JobRow = typeof jobListings.$inferSelect
export type JobStatus = JobRow["status"]

export interface PublishedJob extends JobData {
  slug: string
}

export function jobToInput(row: JobRow): JobData {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    department: row.department,
    location: row.location,
    employmentType: row.employmentType as JobData["employmentType"],
    experience: row.experience,
    description: row.description,
    responsibilities: row.responsibilities,
    requiredSkills: row.requiredSkills,
    applicationInstructions: row.applicationInstructions,
    deadline: row.deadline,
  }
}

function columns(data: JobData) {
  const { id: _id, ...rest } = data
  void _id
  return rest
}

export async function listJobs(params: ListParams) {
  const db = getDb()
  const statuses = ["draft", "published", "closed", "archived"] as const
  const where = whereAll([
    isNull(jobListings.deletedAt),
    params.q ? or(ilike(jobListings.title, likeTerm(params.q)), ilike(jobListings.department, likeTerm(params.q)), ilike(jobListings.location, likeTerm(params.q))) : undefined,
    statuses.includes(params.status as JobStatus) ? eq(jobListings.status, params.status as JobStatus) : undefined,
  ])
  const order = params.sort === "title" ? [asc(jobListings.title)] : params.sort === "deadline" ? [asc(jobListings.deadline)] : [desc(jobListings.updatedAt)]
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ row: jobListings, updatedByName: adminUsers.name })
      .from(jobListings)
      .leftJoin(adminUsers, eq(adminUsers.id, jobListings.updatedById))
      .where(where)
      .orderBy(...order)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(jobListings).where(where),
  ])
  const today = todayIso()
  return {
    total,
    items: rows.map(({ row, updatedByName }) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      department: row.department,
      location: row.location,
      employmentType: row.employmentType,
      deadline: row.deadline,
      status: row.status,
      expired: Boolean(row.deadline && row.deadline < today),
      hasUnpublishedChanges: row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt),
      updatedAt: row.updatedAt.toISOString(),
      updatedByName,
    })),
  }
}

export async function getJob(id: string) {
  const [row] = await getDb().select().from(jobListings).where(eq(jobListings.id, id))
  return row && !row.deletedAt ? row : null
}

export async function createJob(admin: AdminContext, input: JobData): Promise<string> {
  const data = jobInputSchema.parse(input)
  try {
    return await getDb().transaction(async (tx) => {
      const [row] = await tx.insert(jobListings).values({ ...columns(data), createdById: admin.user.id, updatedById: admin.user.id }).returning()
      await recordAudit(tx, { actor: admin.actor, action: "job.created", entityType: "job", entityId: row.id, summary: `Created job listing draft "${row.title}"` })
      return row.id
    })
  } catch (error) {
    rethrowSlugConflict(error, "job listing")
  }
}

export async function updateJob(admin: AdminContext, id: string, input: JobData, expectedUpdatedAt?: string): Promise<void> {
  const data = jobInputSchema.parse(input)
  try {
    await getDb().transaction(async (tx) => {
      const [existing] = await tx.select().from(jobListings).where(eq(jobListings.id, id)).for("update")
      if (!existing || existing.deletedAt) throw new ActionError("not_found", "This job listing no longer exists.")
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new ActionError("conflict", "This listing was changed by someone else after you opened it. Reload to continue.")
      }
      const next = columns(data)
      await tx.update(jobListings).set({ ...next, updatedAt: new Date(), updatedById: admin.user.id }).where(eq(jobListings.id, id))
      await recordAudit(tx, {
        actor: admin.actor,
        action: "job.updated",
        entityType: "job",
        entityId: id,
        summary: `Saved draft of "${data.title}"`,
        metadata: { fields: changedFields(existing as unknown as Record<string, unknown>, next) },
      })
    })
  } catch (error) {
    rethrowSlugConflict(error, "job listing")
  }
}

/** Publishes the current draft, or reopens a closed listing with its current content. */
export async function publishJob(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(jobListings).where(eq(jobListings.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This job listing no longer exists.")
    const data = jobInputSchema.parse(jobToInput(row))
    throwIfErrors(jobRequiredErrors(data, todayIso()), "Complete the required fields before publishing.")
    const snapshot: PublishedJob = { ...data }
    const now = new Date()
    await tx
      .update(jobListings)
      .set({ status: "published", publishedSlug: data.slug, publishedData: snapshot as unknown as Record<string, unknown>, publishedAt: now, closedAt: null, updatedAt: now, updatedById: admin.user.id })
      .where(eq(jobListings.id, id))
    const revision = await createRevision(tx, {
      entityType: "job",
      entityId: id,
      kind: "publish",
      summary: `${row.status === "closed" ? "Reopened" : "Published"} "${data.title}"`,
      snapshot: snapshot as unknown as Record<string, unknown>,
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await recordAudit(tx, {
      actor: admin.actor,
      action: row.status === "closed" ? "job.reopened" : "job.published",
      entityType: "job",
      entityId: id,
      summary: `${row.status === "closed" ? "Reopened" : "Published"} "${data.title}" (revision ${revision})`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.jobs])
}

const TRANSITIONS: Record<"close" | "archive" | "unpublish", { from: JobStatus[]; to: JobStatus; verb: string }> = {
  close: { from: ["published"], to: "closed", verb: "Closed applications for" },
  archive: { from: ["draft", "published", "closed"], to: "archived", verb: "Archived" },
  unpublish: { from: ["published", "closed"], to: "draft", verb: "Unpublished" },
}

export async function transitionJob(admin: AdminContext, id: string, transition: keyof typeof TRANSITIONS): Promise<void> {
  const rule = TRANSITIONS[transition]
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(jobListings).where(eq(jobListings.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This job listing no longer exists.")
    if (!rule.from.includes(row.status)) throw new ActionError("invalid", `A ${row.status} listing cannot be ${rule.to === "draft" ? "unpublished" : rule.to}.`)
    const withdrawn = rule.to !== "closed"
    await tx
      .update(jobListings)
      .set({
        status: rule.to,
        closedAt: rule.to === "closed" ? new Date() : row.closedAt,
        ...(withdrawn ? { publishedSlug: null, publishedData: null } : {}),
        updatedAt: new Date(),
        updatedById: admin.user.id,
      })
      .where(eq(jobListings.id, id))
    await recordAudit(tx, { actor: admin.actor, action: `job.${transition === "close" ? "closed" : transition === "archive" ? "archived" : "unpublished"}`, entityType: "job", entityId: id, summary: `${rule.verb} "${row.title}"` })
  })
  await invalidatePublicContent([CACHE_TAGS.jobs])
}

export async function deleteJob(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(jobListings).where(eq(jobListings.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This job listing no longer exists.")
    await tx
      .update(jobListings)
      .set({ status: "archived", publishedSlug: null, publishedData: null, deletedAt: new Date(), deletedById: admin.user.id, updatedAt: new Date() })
      .where(eq(jobListings.id, id))
    await recordAudit(tx, { actor: admin.actor, action: "job.deleted", entityType: "job", entityId: id, summary: `Deleted job listing "${row.title}"` })
  })
  await invalidatePublicContent([CACHE_TAGS.jobs])
}

/**
 * Open positions for the public careers page: published, not deleted, and the
 * deadline (if any) not yet passed. Closed listings are never shown as open.
 */
export async function readOpenJobs(): Promise<PublishedJob[]> {
  const rows = await getDb()
    .select({ id: jobListings.id, data: jobListings.publishedData })
    .from(jobListings)
    .where(
      and(
        eq(jobListings.status, "published"),
        isNull(jobListings.deletedAt),
        or(isNull(jobListings.deadline), gte(jobListings.deadline, sql`current_date`))
      )
    )
    // Soonest deadline first; open-ended listings after them.
    .orderBy(sql`${jobListings.deadline} ASC NULLS LAST`, asc(jobListings.title))
  return rows.flatMap((row) => (row.data ? [{ ...(row.data as unknown as PublishedJob), id: row.id }] : []))
}

export async function countActiveJobs(): Promise<number> {
  const [{ value }] = await getDb()
    .select({ value: count() })
    .from(jobListings)
    .where(and(eq(jobListings.status, "published"), isNull(jobListings.deletedAt), or(isNull(jobListings.deadline), gte(jobListings.deadline, sql`current_date`))))
  return value
}

/** An open position by slug; closed, archived and expired listings are not returned. */
export async function readOpenJobBySlug(slug: string): Promise<PublishedJob | null> {
  const jobs = await readOpenJobs()
  return jobs.find((job) => job.slug === slug) ?? null
}

export async function readJobDraftBySlug(slug: string): Promise<PublishedJob | null> {
  const [row] = await getDb().select().from(jobListings).where(and(eq(jobListings.slug, slug), isNull(jobListings.deletedAt)))
  return row ? { ...jobToInput(row) } : null
}
