import "server-only"
import { eq, sql } from "drizzle-orm"
import { analyticsBatchSchema, SERVER_EVENT_TYPES, type AnalyticsBatch } from "@/lib/analytics/events"
import { getDb } from "../db/client"
import { analyticsEvents, analyticsSessions, type TrafficClassification } from "../db/schema/analytics"
import { readAnalyticsSettings } from "../services/settings-service"
import { classifySource } from "./classify"

/**
 * Turning a browser's claim into a stored row.
 *
 * ## The posture
 *
 * Everything here arrives from a stranger. The batch is validated against a
 * strict schema, the path is stripped of anything identifying before it is
 * believed, timestamps are clamped to a window the browser cannot escape, and
 * the event type is checked against the list a browser is allowed to claim.
 *
 * Nothing in this file can mark an order paid. The server-only event types are
 * refused outright rather than ignored, so an attempt shows up as an error
 * instead of quietly doing nothing.
 */

export interface IngestContext {
  classification: TrafficClassification
  userAgent: string | null
  browser: string
  os: string
  /** Derived from the user-agent on the server, not taken from the batch. */
  device: "desktop" | "mobile" | "tablet" | "unknown"
  ownHost: string
}

export type IngestResult =
  | { ok: true; accepted: number; duplicates: number; rejected: number }
  | { ok: false; reason: "disabled" | "invalid" | "forbidden_type"; detail?: string }

/**
 * How far out of step a browser clock may be and still be believed.
 *
 * Clocks are wrong, and a tab restored from sleep can flush events minutes
 * late, so some tolerance is required. Past that, the timestamp is replaced
 * with arrival time rather than the row being dropped: a slightly misplaced
 * event is better than a missing one, and an event dated 2031 would distort
 * every report that has a date axis.
 */
const CLOCK_TOLERANCE_MS = 10 * 60 * 1000
const BACKFILL_TOLERANCE_MS = 6 * 60 * 60 * 1000

function clampTimestamp(at: number, now: number): Date {
  if (!Number.isFinite(at)) return new Date(now)
  if (at > now + CLOCK_TOLERANCE_MS) return new Date(now)
  if (at < now - BACKFILL_TOLERANCE_MS) return new Date(now - BACKFILL_TOLERANCE_MS)
  return new Date(at)
}

/**
 * Stores a validated batch.
 *
 * Returns counts rather than throwing on a duplicate: a replayed beacon is
 * normal, not an error, and the browser must not be encouraged to retry.
 */
export async function ingestBatch(raw: unknown, context: IngestContext): Promise<IngestResult> {
  const settings = await readAnalyticsSettings()
  if (!settings.enabled) return { ok: false, reason: "disabled" }

  // A browser claiming a payment is refused loudly. This is the line between
  // "what the page saw" and "what the money did".
  if (typeof raw === "object" && raw !== null && "events" in raw) {
    const events = (raw as { events?: unknown }).events
    if (Array.isArray(events)) {
      const forbidden = events.find(
        (event) =>
          typeof event === "object" &&
          event !== null &&
          SERVER_EVENT_TYPES.includes((event as { type?: string }).type as (typeof SERVER_EVENT_TYPES)[number])
      )
      if (forbidden) {
        return { ok: false, reason: "forbidden_type", detail: "This event type is recorded by the server only." }
      }
    }
  }

  const parsed = analyticsBatchSchema.safeParse(raw)
  if (!parsed.success) {
    return { ok: false, reason: "invalid", detail: parsed.error.issues[0]?.message }
  }

  const batch: AnalyticsBatch = parsed.data
  const now = Date.now()
  const db = getDb()

  // Events the settings say not to collect are dropped here rather than at the
  // browser, so turning a switch off takes effect even for a page already open.
  const permitted = batch.events.filter((event) => {
    if (event.type === "page_view" && !settings.trackPageViews) return false
    if (event.type === "section_view" && !settings.trackSectionEngagement) return false
    if (event.type === "cta_click" && !settings.trackClicks) return false
    if (!settings.trackDownloads && ["download_request", "download_redirect", "document_open", "document_download"].includes(event.type)) {
      return false
    }
    if (
      !settings.trackCommerce &&
      ["product_view", "product_config_change", "cart_add", "cart_remove", "cart_view", "checkout_start", "payment_method_select"].includes(
        event.type
      )
    ) {
      return false
    }
    return true
  })

  const rejected = batch.events.length - permitted.length
  if (permitted.length === 0) return { ok: true, accepted: 0, duplicates: 0, rejected }

  await upsertSession(batch, context, now)

  const rows = permitted.map((event) => ({
    eventId: event.id,
    type: event.type,
    sessionId: batch.sessionId,
    visitorId: batch.visitorId,
    path: event.path,
    targetId: event.targetId ?? "",
    label: event.label ?? "",
    engagedMs: event.engagedMs ?? 0,
    properties: event.properties ?? null,
    classification: context.classification,
    // The browser does not get to say whether something is a demo. Commerce
    // events are reconciled against the order record on the server.
    isDemo: false,
    occurredAt: clampTimestamp(event.at, now),
  }))

  // The unique index on event_id is the deduplication; conflicting rows are
  // dropped without an error, which is what a replayed beacon deserves.
  const inserted = await db.insert(analyticsEvents).values(rows).onConflictDoNothing({ target: analyticsEvents.eventId }).returning({
    id: analyticsEvents.id,
  })

  const pageViews = permitted.filter((event) => event.type === "page_view").length
  const engaged = permitted.reduce((sum, event) => sum + (event.engagedMs ?? 0), 0)
  const lastPath = permitted[permitted.length - 1]?.path ?? ""

  await db
    .update(analyticsSessions)
    .set({
      lastSeenAt: new Date(now),
      exitPath: lastPath || sql`${analyticsSessions.exitPath}`,
      pageViews: sql`${analyticsSessions.pageViews} + ${pageViews}`,
      engagedMs: sql`${analyticsSessions.engagedMs} + ${engaged}`,
    })
    .where(eq(analyticsSessions.id, batch.sessionId))

  return { ok: true, accepted: inserted.length, duplicates: rows.length - inserted.length, rejected }
}

/**
 * Creates the session row on first contact, and leaves it alone afterwards.
 *
 * The landing page, source and device are properties of how the session began,
 * so a later batch must not overwrite them — a visitor who arrives from a
 * search and then navigates is still a search visitor.
 */
async function upsertSession(batch: AnalyticsBatch, context: IngestContext, now: number): Promise<void> {
  const session = batch.session
  const db = getDb()

  if (!session) {
    // Mid-session batch: touch the clock and nothing else.
    await db.update(analyticsSessions).set({ lastSeenAt: new Date(now) }).where(eq(analyticsSessions.id, batch.sessionId))
    return
  }

  const source = classifySource({
    referrerDomain: session.referrerDomain ?? "",
    utmSource: session.utmSource ?? "",
    utmMedium: session.utmMedium ?? "",
    utmCampaign: session.utmCampaign ?? "",
  })

  await db
    .insert(analyticsSessions)
    .values({
      id: batch.sessionId,
      visitorId: batch.visitorId,
      startedAt: new Date(now),
      lastSeenAt: new Date(now),
      landingPath: session.landingPath,
      exitPath: session.landingPath,
      source,
      referrerDomain: session.referrerDomain ?? "",
      utmSource: session.utmSource ?? "",
      utmMedium: session.utmMedium ?? "",
      utmCampaign: session.utmCampaign ?? "",
      device: context.device,
      browser: context.browser,
      os: context.os,
      isReturning: session.isReturning ?? false,
      classification: context.classification,
    })
    // A second "session start" is a restored tab, not a new visit.
    .onConflictDoNothing({ target: analyticsSessions.id })
}

/**
 * Records an event the server is the authority for: a verified payment, an
 * order, a refund.
 *
 * Separate from `ingestBatch` and unreachable from the public route, because
 * these are the only events that may claim money moved. `isDemo` is set from
 * the order itself, so a rehearsal can never be counted as revenue.
 */
export async function recordServerEvent(input: {
  type: (typeof SERVER_EVENT_TYPES)[number]
  eventId: string
  sessionId?: string
  path?: string
  targetId?: string
  label?: string
  isDemo: boolean
  properties?: Record<string, string | number | boolean>
  occurredAt?: Date
}): Promise<void> {
  const settings = await readAnalyticsSettings()
  if (!settings.enabled || !settings.trackCommerce) return

  await getDb()
    .insert(analyticsEvents)
    .values({
      eventId: input.eventId,
      type: input.type,
      // A server event may have no browser session: a webhook arrives long
      // after the tab closed. The empty string keeps the column honest rather
      // than inventing an id that would join to nothing.
      sessionId: input.sessionId ?? "",
      visitorId: "",
      path: input.path ?? "",
      targetId: input.targetId ?? "",
      label: input.label ?? "",
      properties: input.properties ?? null,
      classification: "visitor",
      isDemo: input.isDemo,
      occurredAt: input.occurredAt ?? new Date(),
    })
    .onConflictDoNothing({ target: analyticsEvents.eventId })
}
