import "server-only"
import { and, asc, count, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm"
import { enquiryReference, type EnquiryFilters, type EnquiryStatus, type PublicEnquiryInput, publicEnquirySchema } from "@/lib/admin/validation/enquiry"
import { recordAudit } from "../audit"
import { toCsv } from "../csv"
import { getDb } from "../db/client"
import { enquiries, enquiryNotes, enquiryStatusEvents } from "../db/schema"
import { ActionError } from "../errors"
import { hitRateLimit } from "../rate-limit"
import { RATE_LIMIT_POLICIES } from "../rate-limit-policies"
import type { RequestMeta } from "../request-context"
import { sha256 } from "../auth/crypto"
import type { AdminContext } from "../auth/guards"
import { likeTerm } from "./editorial-shared"
import { readSystemSettings } from "./settings-service"

const SUBMISSION_RULE = RATE_LIMIT_POLICIES.publicEnquiry

/**
 * Stores a public contact-form submission. Bots that fill the honeypot get the
 * same success response without anything being stored. No IP address or user
 * agent is kept with the enquiry (only a transient rate-limit counter).
 */
export async function submitPublicEnquiry(input: PublicEnquiryInput, request: RequestMeta): Promise<{ reference: string | null }> {
  const data = publicEnquirySchema.parse(input)
  if (data.website) return { reference: null }

  const settings = await readSystemSettings()
  if (!settings.enquiriesEnabled) {
    throw new ActionError("forbidden", "Online enquiries are temporarily unavailable. Please call or e-mail us instead.")
  }
  const limit = await hitRateLimit(`enquiry:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`, SUBMISSION_RULE)
  if (!limit.allowed) throw new ActionError("rate_limited", "You have sent several enquiries in a short time. Please try again later or call us.")

  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .insert(enquiries)
      .values({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        company: data.company,
        interest: data.interest,
        message: data.message,
        sourcePage: data.sourcePage,
        sourceForm: "contact",
      })
      .returning({ id: enquiries.id, serial: enquiries.serial })
    await tx.insert(enquiryStatusEvents).values({ enquiryId: row.id, fromStatus: null, toStatus: "new", changedByName: "Website contact form" })
    const reference = enquiryReference(row.serial)
    await recordAudit(tx, {
      actor: null,
      action: "enquiry.received",
      entityType: "enquiry",
      entityId: row.id,
      summary: `Received ${reference} from the website contact form`,
      metadata: { sourcePage: data.sourcePage },
      request: { ip: null, userAgent: null },
    })
    return { reference }
  })
}

function filterConditions(filters: Partial<EnquiryFilters>): SQL | undefined {
  const conditions: SQL[] = []
  if (filters.q) {
    const term = likeTerm(filters.q)
    const serial = /^(enq-)?0*(\d{1,9})$/i.exec(filters.q)?.[2]
    conditions.push(
      or(
        ilike(enquiries.fullName, term),
        ilike(enquiries.email, term),
        ilike(enquiries.company, term),
        ilike(enquiries.phone, term),
        ...(serial ? [eq(enquiries.serial, Number(serial))] : [])
      )!
    )
  }
  if (filters.status) conditions.push(eq(enquiries.status, filters.status))
  if (filters.from) conditions.push(gte(enquiries.createdAt, new Date(`${filters.from}T00:00:00Z`)))
  if (filters.to) conditions.push(lt(enquiries.createdAt, sql`${`${filters.to}T00:00:00Z`}::timestamptz + interval '1 day'`))
  return conditions.length ? and(...conditions) : undefined
}

function orderFor(sort: EnquiryFilters["sort"] | undefined) {
  if (sort === "oldest") return [asc(enquiries.createdAt)]
  if (sort === "name") return [asc(enquiries.fullName), desc(enquiries.createdAt)]
  return [desc(enquiries.createdAt)]
}

export async function listEnquiries(filters: Partial<EnquiryFilters>, page: number, pageSize: number) {
  const db = getDb()
  const where = filterConditions(filters)
  const [rows, [{ total }], statusCounts] = await Promise.all([
    db
      .select({
        id: enquiries.id,
        serial: enquiries.serial,
        fullName: enquiries.fullName,
        email: enquiries.email,
        phone: enquiries.phone,
        company: enquiries.company,
        interest: enquiries.interest,
        status: enquiries.status,
        createdAt: enquiries.createdAt,
        sourcePage: enquiries.sourcePage,
      })
      .from(enquiries)
      .where(where)
      .orderBy(...orderFor(filters.sort))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(enquiries).where(where),
    db.select({ status: enquiries.status, value: count() }).from(enquiries).groupBy(enquiries.status),
  ])
  return {
    total,
    counts: Object.fromEntries(statusCounts.map((row) => [row.status, row.value])) as Partial<Record<EnquiryStatus, number>>,
    items: rows.map((row) => ({ ...row, reference: enquiryReference(row.serial), createdAt: row.createdAt.toISOString() })),
  }
}

export async function getEnquiryDetail(id: string) {
  const db = getDb()
  const [row] = await db.select().from(enquiries).where(eq(enquiries.id, id))
  if (!row) return null
  const [notes, events] = await Promise.all([
    db.select().from(enquiryNotes).where(eq(enquiryNotes.enquiryId, id)).orderBy(desc(enquiryNotes.createdAt)),
    db.select().from(enquiryStatusEvents).where(eq(enquiryStatusEvents.enquiryId, id)).orderBy(asc(enquiryStatusEvents.createdAt)),
  ])
  return {
    enquiry: { ...row, reference: enquiryReference(row.serial), createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), closedAt: row.closedAt?.toISOString() ?? null },
    notes: notes.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() })),
    events: events.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
  }
}

export async function changeEnquiryStatus(admin: AdminContext, id: string, status: EnquiryStatus): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select({ status: enquiries.status, serial: enquiries.serial }).from(enquiries).where(eq(enquiries.id, id)).for("update")
    if (!row) throw new ActionError("not_found", "This enquiry no longer exists.")
    if (row.status === status) return
    await tx
      .update(enquiries)
      .set({ status, updatedAt: new Date(), closedAt: status === "closed" ? new Date() : null })
      .where(eq(enquiries.id, id))
    await tx.insert(enquiryStatusEvents).values({ enquiryId: id, fromStatus: row.status, toStatus: status, changedById: admin.user.id, changedByName: admin.user.name })
    await recordAudit(tx, {
      actor: admin.actor,
      action: "enquiry.status_changed",
      entityType: "enquiry",
      entityId: id,
      summary: `${enquiryReference(row.serial)}: ${row.status} → ${status}`,
      metadata: { from: row.status, to: status },
    })
  })
}

export async function addEnquiryNote(admin: AdminContext, id: string, body: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select({ serial: enquiries.serial }).from(enquiries).where(eq(enquiries.id, id))
    if (!row) throw new ActionError("not_found", "This enquiry no longer exists.")
    await tx.insert(enquiryNotes).values({ enquiryId: id, authorId: admin.user.id, authorName: admin.user.name, body })
    await tx.update(enquiries).set({ updatedAt: new Date() }).where(eq(enquiries.id, id))
    // The note text is internal and never copied into the audit trail.
    await recordAudit(tx, { actor: admin.actor, action: "enquiry.note_added", entityType: "enquiry", entityId: id, summary: `Added an internal note to ${enquiryReference(row.serial)}` })
  })
}

/** Permanent erasure (e.g. a data-deletion request). Notes and history go with it. */
export async function deleteEnquiry(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select({ serial: enquiries.serial }).from(enquiries).where(eq(enquiries.id, id))
    if (!row) throw new ActionError("not_found", "This enquiry no longer exists.")
    await tx.delete(enquiries).where(eq(enquiries.id, id))
    await recordAudit(tx, { actor: admin.actor, action: "enquiry.deleted", entityType: "enquiry", entityId: id, summary: `Permanently deleted ${enquiryReference(row.serial)} and its notes` })
  })
}

const EXPORT_LIMIT = 10_000

/**
 * CSV of the currently filtered enquiries. Internal notes are never exported.
 * The export itself is audited with the filter and row count, not the data.
 */
export async function exportEnquiriesCsv(admin: AdminContext, filters: Partial<EnquiryFilters>, request: RequestMeta): Promise<{ csv: string; count: number }> {
  const db = getDb()
  const rows = await db
    .select()
    .from(enquiries)
    .where(filterConditions(filters))
    .orderBy(...orderFor(filters.sort))
    .limit(EXPORT_LIMIT + 1)
  if (rows.length > EXPORT_LIMIT) throw new ActionError("invalid", `Narrow the filters: exports are limited to ${EXPORT_LIMIT.toLocaleString("en-IN")} enquiries.`)

  const csv = toCsv(
    ["Reference", "Submitted (UTC)", "Status", "Full name", "Email", "Phone", "Company", "Interest", "Source page", "Message"],
    rows.map((row) => [
      enquiryReference(row.serial),
      row.createdAt.toISOString(),
      row.status,
      row.fullName,
      row.email,
      row.phone,
      row.company,
      row.interest,
      row.sourcePage,
      row.message,
    ])
  )
  await recordAudit(db, {
    actor: admin.actor,
    action: "enquiry.exported",
    entityType: "enquiry",
    summary: `Exported ${rows.length} enquiries to CSV`,
    metadata: { filters: { status: filters.status ?? null, from: filters.from ?? null, to: filters.to ?? null, search: Boolean(filters.q) }, rows: rows.length },
    request,
  })
  return { csv, count: rows.length }
}

export async function enquiryMetrics() {
  const db = getDb()
  const [byStatus, [{ lastWeek }]] = await Promise.all([
    db.select({ status: enquiries.status, value: count() }).from(enquiries).groupBy(enquiries.status),
    db.select({ lastWeek: count() }).from(enquiries).where(gte(enquiries.createdAt, sql`now() - interval '7 days'`)),
  ])
  const counts = Object.fromEntries(byStatus.map((row) => [row.status, row.value])) as Partial<Record<EnquiryStatus, number>>
  return { new: counts.new ?? 0, inProgress: counts.in_progress ?? 0, closed: counts.closed ?? 0, lastWeek }
}

/** Weekly submission counts for the last `weeks` weeks (for the dashboard trend). */
export async function enquiryWeeklyTrend(weeks = 8): Promise<{ week: string; count: number }[]> {
  const result = await getDb().execute<{ week: string; count: number }>(sql`
    SELECT to_char(series.week, 'YYYY-MM-DD') AS week, count(e.id)::int AS count
    FROM generate_series(date_trunc('week', now()) - ${weeks - 1} * interval '1 week', date_trunc('week', now()), interval '1 week') AS series(week)
    LEFT JOIN enquiries e ON date_trunc('week', e.created_at) = series.week
    GROUP BY series.week
    ORDER BY series.week
  `)
  return result.rows
}

