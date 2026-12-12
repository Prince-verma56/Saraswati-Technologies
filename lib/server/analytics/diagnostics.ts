import "server-only"
import { and, between, desc, eq, gte, sql } from "drizzle-orm"
import { getDb } from "../db/client"
import { analyticsEvents, type TrafficClassification } from "../db/schema/analytics"
import { deploymentEnvironment } from "../env"
import { readAnalyticsSettings } from "../services/settings-service"
import type { DateRange } from "./reports"

/**
 * Why a report is empty.
 *
 * "Nothing recorded" is the least useful thing a dashboard can say. There are
 * at least six reasons the number could be zero, and five of them are
 * configuration rather than an absence of visitors:
 *
 *  - tracking is switched off
 *  - nobody has accepted the notice yet
 *  - events exist, but under a different traffic class
 *  - events exist, but outside the selected dates
 *  - nothing on the site is marked up to be tracked
 *  - events genuinely have not happened
 *
 * Telling them apart takes a handful of cheap queries, and getting it wrong
 * costs an afternoon of looking for a bug that is a filter.
 */

export interface AnalyticsDiagnostics {
  trackingEnabled: boolean
  consentRequired: boolean
  /** Which exclusions are on, and whether this deployment trips them. */
  excludesLocalhost: boolean
  excludesAdmins: boolean
  deployment: "local" | "preview" | "production"

  /** Events of any class, any date. Zero means nothing has ever arrived. */
  totalEverRecorded: number
  /** The most recent event of any class, which proves ingestion works. */
  lastEventAt: Date | null
  lastEventType: string | null
  /** Events in the last 60 seconds — the "is it live right now" signal. */
  lastMinute: number

  /** Events in the selected window, by class, so a wrong tab is obvious. */
  inRangeByClass: Record<TrafficClassification, number>
  /** Events of the selected class outside the window. */
  outsideRange: number

  /** Clicks specifically, which is the report most often empty. */
  clicksEverRecorded: number
}

export async function analyticsDiagnostics(
  range: DateRange,
  classification: TrafficClassification
): Promise<AnalyticsDiagnostics> {
  const settings = await readAnalyticsSettings()
  const db = getDb()
  const minuteAgo = new Date(Date.now() - 60_000)

  const [totals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      clicks: sql<number>`count(*) filter (where ${analyticsEvents.type} in ('cta_click','cart_add'))::int`,
      lastMinute: sql<number>`count(*) filter (where ${analyticsEvents.occurredAt} >= ${minuteAgo})::int`,
    })
    .from(analyticsEvents)

  const [latest] = await db
    .select({ at: analyticsEvents.occurredAt, type: analyticsEvents.type })
    .from(analyticsEvents)
    .orderBy(desc(analyticsEvents.occurredAt))
    .limit(1)

  const byClass = await db
    .select({ classification: analyticsEvents.classification, count: sql<number>`count(*)::int` })
    .from(analyticsEvents)
    .where(between(analyticsEvents.occurredAt, range.from, range.to))
    .groupBy(analyticsEvents.classification)

  const inRangeByClass: Record<TrafficClassification, number> = { visitor: 0, internal: 0, bot: 0 }
  for (const row of byClass) inRangeByClass[row.classification] = Number(row.count)

  const [outside] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(analyticsEvents)
    .where(
      and(
        eq(analyticsEvents.classification, classification),
        sql`(${analyticsEvents.occurredAt} < ${range.from} or ${analyticsEvents.occurredAt} > ${range.to})`
      )
    )

  return {
    trackingEnabled: settings.enabled,
    consentRequired: settings.consentRequired,
    excludesLocalhost: settings.excludeLocalhost,
    excludesAdmins: settings.excludeAdmins,
    deployment: deploymentEnvironment(),
    totalEverRecorded: Number(totals?.total ?? 0),
    lastEventAt: latest?.at ?? null,
    lastEventType: latest?.type ?? null,
    lastMinute: Number(totals?.lastMinute ?? 0),
    inRangeByClass,
    outsideRange: Number(outside?.count ?? 0),
    clicksEverRecorded: Number(totals?.clicks ?? 0),
  }
}

export interface DiagnosticFinding {
  severity: "blocker" | "explanation" | "ok"
  title: string
  detail: string
}

/**
 * Turns the measurements into the sentence an owner actually needs, ordered so
 * the first one is the thing to deal with.
 */
export function explainEmptyReport(
  diagnostics: AnalyticsDiagnostics,
  classification: TrafficClassification,
  what: "clicks" | "events"
): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []

  if (!diagnostics.trackingEnabled) {
    findings.push({
      severity: "blocker",
      title: "Analytics is switched off",
      detail: "No event is accepted or recorded while the master switch in Analytics Settings is off.",
    })
    return findings
  }

  if (diagnostics.totalEverRecorded === 0) {
    findings.push({
      severity: "explanation",
      title: "Nothing has ever been recorded",
      detail: diagnostics.consentRequired
        ? "Measurement begins only when a visitor accepts the notice on the public site. Until somebody does, there is no identifier, no session and no event — which is the intended behaviour, not a fault."
        : "No event has reached the server yet.",
    })
    return findings
  }

  // Events exist. So the question is why these ones are not here.
  const elsewhere = (Object.entries(diagnostics.inRangeByClass) as [TrafficClassification, number][])
    .filter(([key, count]) => key !== classification && count > 0)

  if (elsewhere.length > 0) {
    findings.push({
      severity: "explanation",
      title: `Activity exists, under a different traffic class`,
      detail:
        `${elsewhere.map(([key, count]) => `${count} ${key}`).join(", ")} in this period. ` +
        `You are viewing ${classification}. Switch the traffic selector above to see it.`,
    })
  }

  if (diagnostics.outsideRange > 0) {
    findings.push({
      severity: "explanation",
      title: "Activity exists outside the selected dates",
      detail: `${diagnostics.outsideRange} ${classification} event${diagnostics.outsideRange === 1 ? "" : "s"} fall outside this range. Widen the date filter.`,
    })
  }

  if (diagnostics.deployment === "local" && diagnostics.excludesLocalhost) {
    findings.push({
      severity: "explanation",
      title: "Your own browsing is excluded",
      detail:
        "This is a local build and 'Exclude local development' is on, so your visits are filed as internal rather than as real visitors. That is correct for production. To watch yourself while testing, turn it off in Analytics Settings — and turn it back on before launch.",
    })
  }

  if (diagnostics.excludesAdmins) {
    findings.push({
      severity: "explanation",
      title: "Signed-in staff are excluded",
      detail:
        "Anyone browsing the public site while signed in to this panel is filed as internal, so the reports are not inflated by your own team.",
    })
  }

  if (what === "clicks" && diagnostics.clicksEverRecorded === 0 && diagnostics.totalEverRecorded > 0) {
    findings.push({
      severity: "blocker",
      title: "Pages are tracked, but no click has ever been recorded",
      detail:
        "Only elements whose markup carries data-analytics-id are counted. If a button you expect is missing from this report, it has not been marked up yet.",
    })
  }

  if (findings.length === 0) {
    findings.push({
      severity: "ok",
      title: "Tracking is working",
      detail: "Events are arriving. This particular report has nothing in the selected window.",
    })
  }

  return findings
}

/** Live ingestion state, for the activity header. */
export async function ingestionPulse(): Promise<{
  lastEventAt: Date | null
  lastMinute: number
  healthy: boolean
}> {
  const db = getDb()
  const minuteAgo = new Date(Date.now() - 60_000)
  const [row] = await db
    .select({
      lastMinute: sql<number>`count(*) filter (where ${analyticsEvents.occurredAt} >= ${minuteAgo})::int`,
      last: sql<Date | null>`max(${analyticsEvents.occurredAt})`,
    })
    .from(analyticsEvents)
    .where(gte(analyticsEvents.occurredAt, new Date(Date.now() - 24 * 60 * 60 * 1000)))

  const lastEventAt = row?.last ? new Date(row.last) : null
  return {
    lastEventAt,
    lastMinute: Number(row?.lastMinute ?? 0),
    // "Live" means something arrived recently — not merely that the page
    // loaded. A green light that is always green tells you nothing.
    healthy: Number(row?.lastMinute ?? 0) > 0,
  }
}
