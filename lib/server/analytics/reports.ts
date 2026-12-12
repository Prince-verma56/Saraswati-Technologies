import "server-only"
import { and, between, countDistinct, desc, eq, inArray, like, sql } from "drizzle-orm"
import { FUNNEL_STAGES } from "@/lib/analytics/events"
import { getDb } from "../db/client"
import { analyticsEvents, analyticsSessions, type TrafficClassification } from "../db/schema/analytics"
import { readAnalyticsSettings } from "../services/settings-service"

/**
 * The reports.
 *
 * ## Every number here is defined, and the definition is shown
 *
 * "Visitors", "sessions", "page views" and "events" are four different things
 * that a careless dashboard presents as one. Each query below counts exactly
 * one of them, and each metric is published with the sentence that defines it
 * so the owner is never reading a number whose meaning they have to guess.
 *
 * ## Bots and staff are excluded, not deleted
 *
 * Every query filters on `classification`, which defaults to `visitor`. The
 * rows are still there: an administrator can ask for internal or bot traffic
 * deliberately. Nothing is destroyed on the strength of a user-agent guess.
 */

export interface DateRange {
  from: Date
  to: Date
  label: string
}

export interface ReportOptions {
  range: DateRange
  /** Which traffic to count. Real visitors unless asked otherwise. */
  classification?: TrafficClassification
  /** Include demo articles and zero-value orders in commerce figures. */
  includeDemo?: boolean
}

function scope(options: ReportOptions) {
  return and(
    between(analyticsEvents.occurredAt, options.range.from, options.range.to),
    eq(analyticsEvents.classification, options.classification ?? "visitor")
  )
}

export interface OverviewMetrics {
  visitors: number
  sessions: number
  pageViews: number
  events: number
  /** Total engaged milliseconds across every session in range. */
  engagedMs: number
  avgSessionEngagedMs: number
  pagesPerSession: number
  returningSessions: number
  /** Sessions with more than one page view, or any engagement at all. */
  engagedSessions: number
}

/**
 * The headline figures.
 *
 * `visitors` counts distinct anonymous visitor ids, so one person reading on
 * Monday and again on Friday is one visitor and two sessions. `pageViews`
 * counts page_view events, which is the only one of these that goes up when
 * somebody refreshes.
 */
export async function overviewMetrics(options: ReportOptions): Promise<OverviewMetrics> {
  const db = getDb()
  const where = scope(options)

  const [totals] = await db
    .select({
      visitors: countDistinct(analyticsEvents.visitorId),
      sessions: countDistinct(analyticsEvents.sessionId),
      events: sql<number>`count(*)::int`,
      pageViews: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'page_view')::int`,
      engagedMs: sql<number>`coalesce(sum(${analyticsEvents.engagedMs}), 0)::bigint`,
    })
    .from(analyticsEvents)
    .where(where)

  const [sessionTotals] = await db
    .select({
      sessions: sql<number>`count(*)::int`,
      returning: sql<number>`count(*) filter (where ${analyticsSessions.isReturning})::int`,
      engaged: sql<number>`count(*) filter (where ${analyticsSessions.engagedMs} > 0 or ${analyticsSessions.pageViews} > 1)::int`,
    })
    .from(analyticsSessions)
    .where(
      and(
        between(analyticsSessions.startedAt, options.range.from, options.range.to),
        eq(analyticsSessions.classification, options.classification ?? "visitor")
      )
    )

  const sessions = Number(totals?.sessions ?? 0)
  const engagedMs = Number(totals?.engagedMs ?? 0)
  const pageViews = Number(totals?.pageViews ?? 0)

  return {
    visitors: Number(totals?.visitors ?? 0),
    sessions,
    pageViews,
    events: Number(totals?.events ?? 0),
    engagedMs,
    avgSessionEngagedMs: sessions > 0 ? Math.round(engagedMs / sessions) : 0,
    pagesPerSession: sessions > 0 ? Number((pageViews / sessions).toFixed(2)) : 0,
    returningSessions: Number(sessionTotals?.returning ?? 0),
    engagedSessions: Number(sessionTotals?.engaged ?? 0),
  }
}

/**
 * A timezone name that PostgreSQL will accept.
 *
 * The settings schema only checks the length, and an unknown zone makes the
 * query throw at report time rather than at save time. Falling back to UTC
 * keeps a mistyped setting from taking the whole dashboard down — the chart
 * is then bucketed differently, which is visible and recoverable, rather than
 * an error page that says nothing about why.
 */
function reportingZone(configured: string): string {
  // Anything outside the shape of an IANA name is rejected before it is near
  // a query, so the inlining below cannot become an injection.
  const shaped = /^[A-Za-z0-9_/+-]{3,60}$/.test(configured) ? configured : ""
  try {
    // Throws for an unknown zone.
    new Intl.DateTimeFormat("en-GB", { timeZone: shaped })
    return shaped
  } catch {
    console.warn(`[analytics] unknown reporting timezone "${configured}"; bucketing in UTC`)
    return "UTC"
  }
}

export interface DailyPoint {
  day: string
  visitors: number
  sessions: number
  pageViews: number
}

/** The time series behind the traffic chart, bucketed in the reporting zone. */
export async function dailyTraffic(options: ReportOptions): Promise<DailyPoint[]> {
  const settings = await readAnalyticsSettings()
  const zone = reportingZone(settings.reportingTimezone)

  // Bucketing happens in the reporting timezone, not UTC: a visit at 02:00 in
  // Kolkata belongs to that day, not to the previous one.
  //
  // The zone is inlined rather than bound. A bound parameter appears as $1 in
  // the SELECT and $5 in the GROUP BY, and PostgreSQL does not recognise two
  // differently-numbered placeholders as the same expression — so the query
  // is rejected for selecting a column that is not grouped. `reportingZone`
  // has already restricted the value to a known IANA name.
  const bucket = sql.raw(`(occurred_at at time zone '${zone}')::date`)
  const rows = await getDb()
    .select({
      day: sql<string>`to_char(${bucket}, 'YYYY-MM-DD')`,
      visitors: countDistinct(analyticsEvents.visitorId),
      sessions: countDistinct(analyticsEvents.sessionId),
      pageViews: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'page_view')::int`,
    })
    .from(analyticsEvents)
    .where(scope(options))
    .groupBy(bucket)
    .orderBy(bucket)

  return rows.map((row) => ({
    day: row.day,
    visitors: Number(row.visitors),
    sessions: Number(row.sessions),
    pageViews: Number(row.pageViews),
  }))
}

export interface PageRow {
  path: string
  title: string
  pageViews: number
  sessions: number
  engagedMs: number
  avgEngagedMs: number
}

export async function topPages(options: ReportOptions, limit = 20): Promise<PageRow[]> {
  const rows = await getDb()
    .select({
      path: analyticsEvents.path,
      title: sql<string>`max(${analyticsEvents.label})`,
      pageViews: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'page_view')::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
      engagedMs: sql<number>`coalesce(sum(${analyticsEvents.engagedMs}), 0)::bigint`,
    })
    .from(analyticsEvents)
    .where(scope(options))
    .groupBy(analyticsEvents.path)
    .orderBy(desc(sql`count(*) filter (where ${analyticsEvents.type} = 'page_view')`))
    .limit(limit)

  return rows
    .filter((row) => row.path !== "")
    .map((row) => {
      const sessions = Number(row.sessions)
      const engagedMs = Number(row.engagedMs)
      return {
        path: row.path,
        // The browser sends the document title, which carries the site suffix.
        title: (row.title ?? "").split(" | ")[0] ?? row.path,
        pageViews: Number(row.pageViews),
        sessions,
        engagedMs,
        avgEngagedMs: sessions > 0 ? Math.round(engagedMs / sessions) : 0,
      }
    })
}

export interface SectionRow {
  id: string
  label: string
  path: string
  views: number
  sessions: number
  engagedMs: number
  avgEngagedMs: number
  /** Share of the sessions that saw the page this section is on. */
  reachPercent: number
}

/**
 * How much attention each section actually held.
 *
 * `avgEngagedMs` is per session that reached the section, not per event: a
 * visitor who scrolls past a section twice contributes one average, not two.
 *
 * Section times do not sum to time on page. Two sections can be half-visible
 * at once and both clocks run — see `useSectionEngagement` for why that is
 * deliberate. The report says so rather than quietly normalising it.
 */
export async function sectionEngagement(options: ReportOptions, limit = 40): Promise<SectionRow[]> {
  const db = getDb()
  const rows = await db
    .select({
      id: analyticsEvents.targetId,
      label: sql<string>`max(${analyticsEvents.label})`,
      path: sql<string>`max(${analyticsEvents.path})`,
      views: sql<number>`count(*)::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
      engagedMs: sql<number>`coalesce(sum(${analyticsEvents.engagedMs}), 0)::bigint`,
    })
    .from(analyticsEvents)
    .where(and(scope(options), eq(analyticsEvents.type, "section_view")))
    .groupBy(analyticsEvents.targetId)
    .orderBy(desc(sql`sum(${analyticsEvents.engagedMs})`))
    .limit(limit)

  // Sessions that viewed each page at all, so reach is a fraction of the
  // people who could have seen the section rather than of everybody.
  const pageSessions = await db
    .select({
      path: analyticsEvents.path,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(and(scope(options), eq(analyticsEvents.type, "page_view")))
    .groupBy(analyticsEvents.path)

  const reachBase = new Map(pageSessions.map((row) => [row.path, Number(row.sessions)]))

  return rows.map((row) => {
    const sessions = Number(row.sessions)
    const engagedMs = Number(row.engagedMs)
    const base = reachBase.get(row.path) ?? 0
    return {
      id: row.id,
      label: row.label || row.id,
      path: row.path,
      views: Number(row.views),
      sessions,
      engagedMs,
      avgEngagedMs: sessions > 0 ? Math.round(engagedMs / sessions) : 0,
      reachPercent: base > 0 ? Math.min(100, Math.round((sessions / base) * 100)) : 0,
    }
  })
}

export interface ClickRow {
  id: string
  label: string
  path: string
  clicks: number
  sessions: number
}

export async function clickAnalytics(options: ReportOptions, limit = 30): Promise<ClickRow[]> {
  const rows = await getDb()
    .select({
      id: analyticsEvents.targetId,
      label: sql<string>`max(${analyticsEvents.label})`,
      path: sql<string>`max(${analyticsEvents.path})`,
      clicks: sql<number>`count(*)::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(and(scope(options), inArray(analyticsEvents.type, ["cta_click", "cart_add"])))
    .groupBy(analyticsEvents.targetId)
    .orderBy(desc(sql`count(*)`))
    .limit(limit)

  return rows.map((row) => ({
    id: row.id,
    label: row.label || row.id,
    path: row.path,
    clicks: Number(row.clicks),
    sessions: Number(row.sessions),
  }))
}

export interface FunnelStage {
  key: string
  label: string
  sessions: number
  /** Share of the stage before it. 100 for the first. */
  conversionFromPrevious: number
  dropOff: number
}

/**
 * The purchase funnel, counted in **distinct sessions per stage**.
 *
 * Not events: a visitor who refreshes checkout four times is one person at
 * that stage, not four, and counting events would make the funnel widen in
 * the middle — which is both impossible and exactly what a naive
 * implementation produces.
 *
 * The last two stages come from server-recorded events only. A browser cannot
 * write them, so a conversion here means the payment service verified money
 * with the provider.
 */
export async function conversionFunnel(options: ReportOptions): Promise<FunnelStage[]> {
  const db = getDb()
  const includeDemo = options.includeDemo ?? false

  const rows = await db
    .select({
      type: analyticsEvents.type,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(
      and(
        between(analyticsEvents.occurredAt, options.range.from, options.range.to),
        eq(analyticsEvents.classification, options.classification ?? "visitor"),
        // A rehearsal must never inflate a conversion rate.
        includeDemo ? undefined : eq(analyticsEvents.isDemo, false),
        inArray(
          analyticsEvents.type,
          FUNNEL_STAGES.map((stage) => stage.key)
        )
      )
    )
    .groupBy(analyticsEvents.type)

  const counts = new Map(rows.map((row) => [row.type, Number(row.sessions)]))

  let previous = 0
  return FUNNEL_STAGES.map((stage, index) => {
    const sessions = counts.get(stage.key) ?? 0
    const conversion = index === 0 ? 100 : previous > 0 ? Number(((sessions / previous) * 100).toFixed(1)) : 0
    const dropOff = index === 0 ? 0 : Math.max(0, previous - sessions)
    previous = index === 0 ? sessions : previous > 0 ? sessions : previous
    return { key: stage.key, label: stage.label, sessions, conversionFromPrevious: conversion, dropOff }
  })
}

export interface BreakdownRow {
  key: string
  sessions: number
}

/** Sessions by one session-level dimension: source, device, browser or OS. */
export async function sessionBreakdown(
  options: ReportOptions,
  dimension: "source" | "device" | "browser" | "os"
): Promise<BreakdownRow[]> {
  const column = {
    source: analyticsSessions.source,
    device: analyticsSessions.device,
    browser: analyticsSessions.browser,
    os: analyticsSessions.os,
  }[dimension]

  const rows = await getDb()
    .select({ key: column, sessions: sql<number>`count(*)::int` })
    .from(analyticsSessions)
    .where(
      and(
        between(analyticsSessions.startedAt, options.range.from, options.range.to),
        eq(analyticsSessions.classification, options.classification ?? "visitor")
      )
    )
    .groupBy(column)
    .orderBy(desc(sql`count(*)`))

  return rows.map((row) => ({ key: row.key || "unknown", sessions: Number(row.sessions) }))
}

/** How much of each classification exists in range, for the traffic filter. */
export async function classificationCounts(range: DateRange): Promise<Record<TrafficClassification, number>> {
  const rows = await getDb()
    .select({
      classification: analyticsEvents.classification,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(between(analyticsEvents.occurredAt, range.from, range.to))
    .groupBy(analyticsEvents.classification)

  const result: Record<TrafficClassification, number> = { visitor: 0, internal: 0, bot: 0 }
  for (const row of rows) result[row.classification] = Number(row.sessions)
  return result
}

/**
 * How many of each event type happened, for the metric tiles.
 *
 * One grouped query rather than a count per tile: four tiles would otherwise
 * be four table scans of the same rows in the same window.
 */
export async function eventTypeTotals(options: ReportOptions): Promise<Record<string, number>> {
  const rows = await getDb()
    .select({ type: analyticsEvents.type, count: sql<number>`count(*)::int` })
    .from(analyticsEvents)
    .where(scope(options))
    .groupBy(analyticsEvents.type)

  return Object.fromEntries(rows.map((row) => [row.type, Number(row.count)]))
}

export interface ProductRow {
  slug: string
  title: string
  cardClicks: number
  detailViews: number
  sessions: number
  addToBag: number
  quoteRequests: number
  /** Share of the sessions that saw it which put it in the bag. */
  bagRate: number
}

/**
 * How each product performs, from the interactions themselves.
 *
 * The product slug travels on the event (`properties.product`) rather than
 * being parsed back out of the identifier. Identifiers are for humans reading
 * a report; parsing one to recover a key is the kind of coupling that breaks
 * the first time somebody renames a button.
 *
 * Demo articles are excluded unless asked for, so a rehearsal never flatters
 * a conversion rate.
 */
export async function productAnalytics(options: ReportOptions, limit = 30): Promise<ProductRow[]> {
  const slug = sql<string>`${analyticsEvents.properties}->>'product'`

  const rows = await getDb()
    .select({
      slug,
      title: sql<string>`max(${analyticsEvents.label})`,
      cardClicks: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'product_view')::int`,
      addToBag: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'cart_add')::int`,
      quoteRequests: sql<number>`count(*) filter (where ${analyticsEvents.targetId} like '%request-quote')::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(
      and(
        scope(options),
        sql`${analyticsEvents.properties}->>'product' is not null`,
        options.includeDemo ? undefined : eq(analyticsEvents.isDemo, false)
      )
    )
    .groupBy(slug)
    .orderBy(desc(sql`count(*)`))
    .limit(limit)

  // Detail-page views are page_view events on /products/<slug>, which carry no
  // product property of their own.
  const detail = await getDb()
    .select({ path: analyticsEvents.path, views: sql<number>`count(*)::int` })
    .from(analyticsEvents)
    .where(and(scope(options), eq(analyticsEvents.type, "page_view"), like(analyticsEvents.path, "/products/%")))
    .groupBy(analyticsEvents.path)

  const detailBySlug = new Map(detail.map((row) => [row.path.replace("/products/", ""), Number(row.views)]))

  return rows
    .filter((row) => Boolean(row.slug))
    .map((row) => {
      const sessions = Number(row.sessions)
      const addToBag = Number(row.addToBag)
      return {
        slug: row.slug,
        title: (row.title ?? row.slug).replace(/^Add /, "").replace(/ to bag$/, ""),
        cardClicks: Number(row.cardClicks),
        detailViews: detailBySlug.get(row.slug) ?? 0,
        sessions,
        addToBag,
        quoteRequests: Number(row.quoteRequests),
        bagRate: sessions > 0 ? Number(((addToBag / sessions) * 100).toFixed(1)) : 0,
      }
    })
}

/**
 * Interactions grouped by what the visitor was doing.
 *
 * Returns the raw pairs; the family mapping lives client-side in
 * `lib/analytics/naming` so the chart and the feed agree about which bucket
 * something belongs to without the rule existing twice.
 */
export async function interactionPairs(options: ReportOptions): Promise<{ type: string; targetId: string; count: number }[]> {
  const rows = await getDb()
    .select({
      type: analyticsEvents.type,
      targetId: analyticsEvents.targetId,
      count: sql<number>`count(*)::int`,
    })
    .from(analyticsEvents)
    .where(scope(options))
    .groupBy(analyticsEvents.type, analyticsEvents.targetId)

  return rows.map((row) => ({ type: row.type, targetId: row.targetId, count: Number(row.count) }))
}

export interface ActionRow {
  key: string
  label: string
  /** What the number means, so a count is never bare. */
  meaning: string
  count: number
  sessions: number
}

/**
 * What visitors do most, ranked.
 *
 * Grouped by the action rather than by the element, so the answer to "do
 * people add to the bag more than they open products?" is one row each rather
 * than something to be totted up from a table of button names.
 *
 * Page views are excluded: every visit produces several, so including them
 * would put "looked at a page" permanently at the top and tell nobody
 * anything.
 */
export async function actionRanking(options: ReportOptions): Promise<ActionRow[]> {
  const MEANING: Record<string, { label: string; meaning: string }> = {
    product_view: { label: "Opened a product", meaning: "A product card or detail page" },
    cart_add: { label: "Added to the bag", meaning: "Intent to buy, not a purchase" },
    cart_remove: { label: "Removed from the bag", meaning: "Changed their mind" },
    cart_view: { label: "Opened the bag", meaning: "Reviewed what they had chosen" },
    cta_click: { label: "Used a call to action", meaning: "Get a Quote, WhatsApp, and similar" },
    product_config_change: { label: "Changed a configuration", meaning: "Duration, users or instances" },
    checkout_start: { label: "Started checkout", meaning: "Reached the payment step" },
    payment_method_select: { label: "Chose a payment method", meaning: "Picked a gateway" },
    section_view: { label: "Read a section", meaning: "Spent measurable time on one part of a page" },
  }

  const rows = await getDb()
    .select({
      type: analyticsEvents.type,
      count: sql<number>`count(*)::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(and(scope(options), sql`${analyticsEvents.type} <> 'page_view'`))
    .groupBy(analyticsEvents.type)
    .orderBy(desc(sql`count(*)`))

  return rows
    .filter((row) => MEANING[row.type])
    .map((row) => ({
      key: row.type,
      label: MEANING[row.type]!.label,
      meaning: MEANING[row.type]!.meaning,
      count: Number(row.count),
      sessions: Number(row.sessions),
    }))
}

/**
 * Products ranked by how often they were opened.
 *
 * Separate from `productAnalytics`, which is a full performance table. This
 * answers one question — which product draws the most attention — so it can
 * sit beside the other rankings without pulling in six more columns.
 */
export async function mostOpenedProducts(options: ReportOptions, limit = 10): Promise<{ slug: string; title: string; opens: number; sessions: number }[]> {
  const slug = sql<string>`${analyticsEvents.properties}->>'product'`
  const rows = await getDb()
    .select({
      slug,
      title: sql<string>`max(${analyticsEvents.label})`,
      opens: sql<number>`count(*)::int`,
      sessions: countDistinct(analyticsEvents.sessionId),
    })
    .from(analyticsEvents)
    .where(
      and(
        scope(options),
        eq(analyticsEvents.type, "product_view"),
        sql`${analyticsEvents.properties}->>'product' is not null`
      )
    )
    .groupBy(slug)
    .orderBy(desc(sql`count(*)`))
    .limit(limit)

  return rows
    .filter((row) => Boolean(row.slug))
    .map((row) => ({
      slug: row.slug,
      title: row.title || row.slug,
      opens: Number(row.opens),
      sessions: Number(row.sessions),
    }))
}

// ── Software downloads ──────────────────────────────────────────────────────

export interface DownloadResourceRow {
  /** The resource slug, carried on the event rather than parsed out of the id. */
  slug: string
  title: string
  platform: string
  /** Download button presses. Intent, not delivery. */
  requests: number
  /** Continuations to the external host. The last thing this site can see. */
  redirects: number
  sessions: number
  /** Share of requests that went on to the host. */
  continuationRate: number
}

export interface DocumentResourceRow {
  slug: string
  title: string
  opens: number
  downloads: number
  sessions: number
}

export interface DownloadReport {
  packages: DownloadResourceRow[]
  documents: DocumentResourceRow[]
  /** Interest by operating system, from the platform carried on each event. */
  byPlatform: { platform: string; requests: number; sessions: number }[]
  /** Which shelves of the library get used. */
  byCategory: { category: string; events: number }[]
  totals: { requests: number; redirects: number; documentOpens: number; documentDownloads: number; sessions: number }
}

/**
 * How the download centre is used.
 *
 * ## The distinction this report exists to preserve
 *
 * A download of a 560 MB package happens on Google's servers. Nothing reports
 * back to this application — not a completion, not a failure, not a cancel.
 * So the honest measures are *requests* (a button was pressed) and
 * *continuations* (the visitor went on to the host), and both are labelled
 * as such everywhere they appear. There is no "downloads" figure here,
 * because there is no way to know one, and a column headed "Downloads"
 * holding a count of clicks is a lie that nobody would ever catch.
 *
 * The slug and platform travel in the event's properties, exactly as the
 * product slug does, so renaming a button cannot orphan a row.
 */
export async function downloadAnalytics(options: ReportOptions, limit = 40): Promise<DownloadReport> {
  const db = getDb()
  const resource = sql<string>`${analyticsEvents.properties}->>'resource'`
  const platform = sql<string>`coalesce(${analyticsEvents.properties}->>'platform', '')`
  const category = sql<string>`coalesce(${analyticsEvents.properties}->>'category', '')`
  const DOWNLOAD_TYPES = ["download_request", "download_redirect", "document_open", "document_download"]

  const inScope = and(scope(options), inArray(analyticsEvents.type, DOWNLOAD_TYPES))

  const [packages, documents, byPlatform, byCategory, [totals]] = await Promise.all([
    db
      .select({
        slug: resource,
        title: sql<string>`max(${analyticsEvents.label})`,
        platform: sql<string>`max(coalesce(${analyticsEvents.properties}->>'platform', ''))`,
        requests: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'download_request')::int`,
        redirects: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'download_redirect')::int`,
        sessions: countDistinct(analyticsEvents.sessionId),
      })
      .from(analyticsEvents)
      .where(
        and(
          scope(options),
          inArray(analyticsEvents.type, ["download_request", "download_redirect"]),
          sql`${analyticsEvents.properties}->>'resource' is not null`
        )
      )
      .groupBy(resource)
      .orderBy(desc(sql`count(*)`))
      .limit(limit),

    db
      .select({
        slug: resource,
        title: sql<string>`max(${analyticsEvents.label})`,
        opens: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'document_open')::int`,
        downloads: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'document_download')::int`,
        sessions: countDistinct(analyticsEvents.sessionId),
      })
      .from(analyticsEvents)
      .where(
        and(
          scope(options),
          inArray(analyticsEvents.type, ["document_open", "document_download"]),
          sql`${analyticsEvents.properties}->>'resource' is not null`
        )
      )
      .groupBy(resource)
      .orderBy(desc(sql`count(*)`))
      .limit(limit),

    db
      .select({
        platform,
        requests: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'download_request')::int`,
        sessions: countDistinct(analyticsEvents.sessionId),
      })
      .from(analyticsEvents)
      .where(and(scope(options), eq(analyticsEvents.type, "download_request"), sql`${analyticsEvents.properties}->>'platform' is not null`))
      .groupBy(platform)
      .orderBy(desc(sql`count(*)`)),

    db
      .select({ category, events: sql<number>`count(*)::int` })
      .from(analyticsEvents)
      .where(and(inScope, sql`${analyticsEvents.properties}->>'category' is not null`))
      .groupBy(category)
      .orderBy(desc(sql`count(*)`))
      .limit(12),

    db
      .select({
        requests: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'download_request')::int`,
        redirects: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'download_redirect')::int`,
        documentOpens: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'document_open')::int`,
        documentDownloads: sql<number>`count(*) filter (where ${analyticsEvents.type} = 'document_download')::int`,
        sessions: countDistinct(analyticsEvents.sessionId),
      })
      .from(analyticsEvents)
      .where(inScope),
  ])

  return {
    packages: packages
      .filter((row) => Boolean(row.slug))
      .map((row) => {
        const requests = Number(row.requests)
        return {
          slug: row.slug,
          title: row.title || row.slug,
          platform: row.platform ?? "",
          requests,
          redirects: Number(row.redirects),
          sessions: Number(row.sessions),
          continuationRate: requests > 0 ? Number(((Number(row.redirects) / requests) * 100).toFixed(1)) : 0,
        }
      }),
    documents: documents
      .filter((row) => Boolean(row.slug))
      .map((row) => ({
        slug: row.slug,
        title: row.title || row.slug,
        opens: Number(row.opens),
        downloads: Number(row.downloads),
        sessions: Number(row.sessions),
      })),
    byPlatform: byPlatform.filter((row) => Boolean(row.platform)).map((row) => ({ platform: row.platform, requests: Number(row.requests), sessions: Number(row.sessions) })),
    byCategory: byCategory.filter((row) => Boolean(row.category)).map((row) => ({ category: row.category, events: Number(row.events) })),
    totals: {
      requests: Number(totals?.requests ?? 0),
      redirects: Number(totals?.redirects ?? 0),
      documentOpens: Number(totals?.documentOpens ?? 0),
      documentDownloads: Number(totals?.documentDownloads ?? 0),
      sessions: Number(totals?.sessions ?? 0),
    },
  }
}
