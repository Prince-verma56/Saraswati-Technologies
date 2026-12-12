import "server-only"
import { lt, sql } from "drizzle-orm"
import { recordAudit } from "../audit"
import type { AdminContext } from "../auth/guards"
import { getDb } from "../db/client"
import { analyticsDailyAggregates, analyticsEvents, analyticsSessions } from "../db/schema/analytics"
import { readAnalyticsSettings } from "../services/settings-service"

/**
 * Deleting analytics data that is past its retention period.
 *
 * ## Why raw events and aggregates have different lifetimes
 *
 * A raw event says what one anonymous visitor did at one moment. A daily
 * aggregate says that 40 sessions read a page on a Tuesday. The first is the
 * kind of record that should not be kept indefinitely; the second carries
 * nobody's activity and is what a year-on-year comparison actually needs.
 *
 * So raw events go after 90 days by default and aggregates live much longer.
 * That is not a compromise — it is the reason to aggregate at all.
 *
 * ## Why it is bounded
 *
 * Deletion runs in batches. A single `DELETE` covering months of events takes
 * a long lock on the busiest table in the system, and a statement timeout
 * part-way through leaves the work undone with nothing to show for it.
 * Batches can be interrupted and resumed, and the next run simply continues.
 */

/** Rows removed per statement. Large enough to finish, small enough to yield. */
const BATCH = 5_000

/** A single run will not exceed this, so a cron job cannot run away. */
const MAX_BATCHES = 40

export interface PurgeResult {
  events: number
  sessions: number
  aggregates: number
  /** True when the cap was reached and more remains for the next run. */
  moreRemaining: boolean
}

export async function purgeExpiredAnalytics(admin?: AdminContext): Promise<PurgeResult> {
  const settings = await readAnalyticsSettings()
  const db = getDb()

  const rawCutoff = new Date(Date.now() - settings.rawRetentionDays * 24 * 60 * 60 * 1000)
  const aggregateCutoff = new Date(Date.now() - settings.aggregateRetentionDays * 24 * 60 * 60 * 1000)

  let events = 0
  let sessions = 0
  let batches = 0
  let moreRemaining = false

  // Events first: sessions are only meaningful while their events exist.
  for (; batches < MAX_BATCHES; batches += 1) {
    const deleted = await db.execute<{ count: number }>(sql`
      WITH expired AS (
        SELECT id FROM ${analyticsEvents}
        WHERE ${analyticsEvents.occurredAt} < ${rawCutoff}
        LIMIT ${BATCH}
      )
      DELETE FROM ${analyticsEvents}
      WHERE id IN (SELECT id FROM expired)
    `)
    const removed = deleted.rowCount ?? 0
    events += removed
    if (removed < BATCH) break
  }
  if (batches >= MAX_BATCHES) moreRemaining = true

  for (let pass = 0; pass < MAX_BATCHES; pass += 1) {
    const deleted = await db.execute(sql`
      WITH expired AS (
        SELECT id FROM ${analyticsSessions}
        WHERE ${analyticsSessions.lastSeenAt} < ${rawCutoff}
        LIMIT ${BATCH}
      )
      DELETE FROM ${analyticsSessions}
      WHERE id IN (SELECT id FROM expired)
    `)
    const removed = deleted.rowCount ?? 0
    sessions += removed
    if (removed < BATCH) break
  }

  const aggregatesDeleted = await db
    .delete(analyticsDailyAggregates)
    .where(lt(analyticsDailyAggregates.day, aggregateCutoff.toISOString().slice(0, 10)))

  const aggregates = aggregatesDeleted.rowCount ?? 0

  // A deletion of visitor data is an auditable act, not a background detail.
  if (admin && (events > 0 || sessions > 0 || aggregates > 0)) {
    await recordAudit(db, {
      actor: admin.actor,
      action: "analytics.retention_purged",
      entityType: "analytics",
      entityId: "retention",
      summary: `Deleted ${events} events and ${sessions} sessions older than ${settings.rawRetentionDays} days`,
      metadata: { events, sessions, aggregates, rawRetentionDays: settings.rawRetentionDays },
    })
  }

  return { events, sessions, aggregates, moreRemaining }
}

/**
 * How much is stored, and how much is about to expire.
 *
 * Shown in settings so the retention period is a decision taken with the
 * numbers in view rather than a figure typed into a box.
 */
export async function retentionSummary(): Promise<{
  events: number
  sessions: number
  aggregates: number
  expiring: number
  oldest: Date | null
}> {
  const settings = await readAnalyticsSettings()
  const db = getDb()
  const cutoff = new Date(Date.now() - settings.rawRetentionDays * 24 * 60 * 60 * 1000)

  const [eventTotals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      expiring: sql<number>`count(*) filter (where ${analyticsEvents.occurredAt} < ${cutoff})::int`,
      oldest: sql<Date | null>`min(${analyticsEvents.occurredAt})`,
    })
    .from(analyticsEvents)

  const [sessionTotals] = await db.select({ total: sql<number>`count(*)::int` }).from(analyticsSessions)
  const [aggregateTotals] = await db.select({ total: sql<number>`count(*)::int` }).from(analyticsDailyAggregates)

  return {
    events: Number(eventTotals?.total ?? 0),
    sessions: Number(sessionTotals?.total ?? 0),
    aggregates: Number(aggregateTotals?.total ?? 0),
    expiring: Number(eventTotals?.expiring ?? 0),
    oldest: eventTotals?.oldest ? new Date(eventTotals.oldest) : null,
  }
}
