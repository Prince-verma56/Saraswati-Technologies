import "server-only"
import { and, asc, count, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm"
import { countryByCode, hasSubdivisions, subdivisionByCode } from "@/data/geography/countries"
import {
  enquiryReference,
  requisitionReference,
  requisitionSchema,
  type EnquiryFilters,
  type EnquiryStatus,
  type PublicEnquiryInput,
  type RequisitionInput,
  publicEnquirySchema,
} from "@/lib/admin/validation/enquiry"
import { resolveUnitPrice } from "@/lib/pricing/format"
import { formatRupees } from "@/lib/pricing/format"
import { computeSubscriptionQuote } from "@/lib/pricing/subscription"
import { readPricingForSlugs } from "./product-pricing-service"
import { recordCouponRedemption, validateCoupon } from "./coupon-service"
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

/**
 * Stores a SAP environment request from the /checkout flow.
 *
 * It becomes an enquiry with `source_form = 'requisition'`, so the team works
 * it from the inbox they already use instead of a second queue.
 *
 * Two things are deliberately not taken from the browser. The country and
 * region are re-resolved from the local dataset, so a tampered payload cannot
 * store a place that does not exist; and every price in the summary is read
 * from `product_pricing`, never from the amount the page was showing.
 */
export async function submitRequisition(
  input: RequisitionInput,
  request: RequestMeta
): Promise<{ reference: string | null }> {
  let data = requisitionSchema.parse(input)
  if (data.website) return { reference: null }

  const settings = await readSystemSettings()
  if (!settings.enquiriesEnabled) {
    throw new ActionError("forbidden", "Online requests are temporarily unavailable. Please call or e-mail us instead.")
  }
  const limit = await hitRateLimit(`requisition:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`, SUBMISSION_RULE)
  if (!limit.allowed) {
    throw new ActionError("rate_limited", "You have sent several requests in a short time. Please try again later or call us.")
  }

  // Country must exist. The region must come from the country's list where we
  // hold one; where we do not, free text is accepted as entered.
  const country = countryByCode(data.countryCode)
  if (!country) throw new ActionError("invalid", "Please choose your country.", { country: ["Choose a country from the list."] })

  let stateName = data.state
  let stateCode = ""
  if (hasSubdivisions(country.code)) {
    const subdivision = subdivisionByCode(country.code, data.stateCode)
    if (!subdivision) {
      throw new ActionError("invalid", "Please choose your state or region.", {
        state: [`Choose a state or region in ${country.name}.`],
      })
    }
    stateName = subdivision.name
    stateCode = subdivision.code
  }

  // A product appears once per request. The bag enforces this, and so does
  // this: two lines for one product in a crafted payload are folded together
  // rather than quoted twice.
  const collapsed = new Map<string, (typeof data.lines)[number]>()
  for (const line of data.lines) {
    const existing = collapsed.get(line.productSlug)
    collapsed.set(
      line.productSlug,
      existing ? { ...existing, quantity: Math.min(100, existing.quantity + line.quantity) } : line
    )
  }
  data = { ...data, lines: [...collapsed.values()] }

  const { summary, couponCodes } = await requisitionSummary(data)

  return getDb().transaction(async (tx) => {
    const [row] = await tx
      .insert(enquiries)
      .values({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        company: data.company,
        country: country.name,
        countryCode: country.code,
        state: stateName,
        stateCode,
        interest: `SAP environment request · ${data.lines.length} system${data.lines.length === 1 ? "" : "s"}`,
        message: summary,
        sourcePage: "/checkout",
        sourceForm: "requisition",
      })
      .returning({ id: enquiries.id, serial: enquiries.serial })
    await tx.insert(enquiryStatusEvents).values({
      enquiryId: row.id,
      fromStatus: null,
      toStatus: "new",
      changedByName: "Website SAP environment request",
    })
    const reference = requisitionReference(row.serial)
    await recordAudit(tx, {
      actor: null,
      action: "enquiry.received",
      entityType: "enquiry",
      entityId: row.id,
      // The summary carries customer detail, so only counts are logged.
      summary: `Received ${reference}: a SAP environment request for ${data.lines.length} system(s)`,
      metadata: { sourcePage: "/checkout", sourceForm: "requisition", systems: data.lines.length, countryCode: country.code },
      request: { ip: null, userAgent: null },
    })
    // Redemptions are counted when the request is stored, inside the same
    // transaction, so a coupon's limit cannot be passed by two requests
    // arriving together.
    for (const code of new Set(couponCodes)) await recordCouponRedemption(tx, code)
    return { reference }
  })
}

/**
 * The request written into the enquiry's message, so the team sees exactly
 * what was asked for without opening another record. Prices are the server's
 * own; a system with no published price is shown as "on quote" rather than
 * being given a number, and a coupon the browser sent is revalidated here
 * before it reduces anything.
 *
 * Returns the codes that actually earned a discount, so only those advance a
 * redemption counter.
 */
async function requisitionSummary(data: ReturnType<typeof requisitionSchema.parse>): Promise<{ summary: string; couponCodes: string[] }> {
  let pricing: Awaited<ReturnType<typeof readPricingForSlugs>> = {}
  try {
    pricing = await readPricingForSlugs(data.lines.map((line) => line.productSlug))
  } catch {
    // Without pricing every line reads "on quote", which is the safe default.
  }

  let total = 0
  let quoted = 0
  const couponCodes: string[] = []

  const lines: string[] = []
  for (const line of data.lines) {
    const record = pricing[line.productSlug]
    const config = record?.subscription

    // A subscription line states its own terms and its own arithmetic, so the
    // team can see exactly what was chosen and what it came to.
    if (line.subscription && record?.showPrice && config?.enabled && config.unitAmount !== null) {
      const bare = computeSubscriptionQuote({
        config,
        months: line.subscription.months,
        users: line.subscription.users,
        coupon: null,
        taxRatePercent: record.taxRatePercent,
        taxInclusive: record.taxInclusive,
      })
      if (bare) {
        const check = line.subscription.couponCode
          ? await validateCoupon({
              code: line.subscription.couponCode,
              productSlug: line.productSlug,
              months: bare.months,
              subtotal: bare.subtotal,
            })
          : null
        const quote =
          check?.ok === true
            ? computeSubscriptionQuote({
                config,
                months: line.subscription.months,
                users: line.subscription.users,
                coupon: check.coupon,
                taxRatePercent: record.taxRatePercent,
                taxInclusive: record.taxInclusive,
              }) ?? bare
            : bare

        total += quote.netAmount
        if (quote.couponCode) couponCodes.push(quote.couponCode)

        const parts = [
          `• ${line.productTitle} — subscription`,
          `    ${quote.months} month(s) × ${quote.users} authorised user(s) at ${formatRupees(quote.unitAmount)} per user per month = ${formatRupees(quote.subtotal)}`,
        ]
        if (quote.durationDiscount > 0) {
          parts.push(`    Term discount (${quote.durationDiscountPercent}%): −${formatRupees(quote.durationDiscount)}`)
        }
        if (quote.couponDiscount > 0 && quote.couponCode) {
          parts.push(`    Coupon ${quote.couponCode}: −${formatRupees(quote.couponDiscount)}`)
        }
        if (line.subscription.couponCode && check?.ok !== true) {
          parts.push(`    Coupon ${line.subscription.couponCode}: not valid for this order, no discount applied`)
        }
        parts.push(`    Line total: ${formatRupees(quote.netAmount)}`)
        lines.push(parts.join("\n"))
        continue
      }
    }

    const unit = resolveUnitPrice(record, line.variantLabel)
    const configuration = line.variantLabel ? ` · ${line.variantLabel}` : ""
    if (unit === null) {
      quoted += 1
      lines.push(`• ${line.productTitle}${configuration} × ${line.quantity} — on quote`)
      continue
    }
    total += unit * line.quantity
    lines.push(`• ${line.productTitle}${configuration} × ${line.quantity} — ${formatRupees(unit * line.quantity)}`)
  }

  const summary = [
    "SAP ENVIRONMENT REQUEST",
    "",
    "Systems requested:",
    ...lines,
    "",
    total > 0 ? `Listed total: ${formatRupees(total)}` : "Listed total: on quote",
    quoted > 0 ? `${quoted} system(s) have no published price and need quoting.` : "",
    data.gstin ? `GSTIN: ${data.gstin}` : "",
  ]
    .filter((line) => line !== "")
    .join("\n")

  return { summary, couponCodes }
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
    ["Reference", "Submitted (UTC)", "Status", "Full name", "Email", "Phone", "Company", "Country", "State/Region", "Interest", "Source page", "Message"],
    rows.map((row) => [
      enquiryReference(row.serial),
      row.createdAt.toISOString(),
      row.status,
      row.fullName,
      row.email,
      row.phone,
      row.company,
      row.country,
      row.state,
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

