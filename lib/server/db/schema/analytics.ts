import { boolean, date, index, integer, jsonb, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { createdAt } from "./columns"

/**
 * First-party analytics.
 *
 * ## What is stored, and what is deliberately not
 *
 * Anonymous identifiers, a page path, a stable element or section id, and a
 * duration. No IP address, no raw user-agent string, no query string, no form
 * value, no customer identity. The visitor id is a random value minted in the
 * browser and is useless for anything but counting — it grants no access to an
 * account or an order, and is never joined to one.
 *
 * ## Why the identifiers are plain columns rather than foreign keys
 *
 * A session row can be pruned by retention while its events are still inside
 * the window, and an event can arrive after its session row has gone. A
 * foreign key would make retention order-dependent and would turn a late
 * event into an ingestion failure, so the relationship is by value and the
 * reports tolerate a missing side.
 */

/** visitor: a real person. internal: staff or a preview build. bot: a crawler. */
export type TrafficClassification = "visitor" | "internal" | "bot"

export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    /**
     * The browser's own id for this event, and the deduplication mechanism.
     *
     * Beacons are retried, tabs are restored and `sendBeacon` offers no
     * delivery receipt, so the same event genuinely does arrive twice. The
     * unique index below is what makes that harmless.
     */
    eventId: varchar("event_id", { length: 64 }).notNull(),

    type: varchar("type", { length: 40 }).notNull(),
    sessionId: varchar("session_id", { length: 64 }).notNull(),
    visitorId: varchar("visitor_id", { length: 64 }).notNull(),

    /** Path only — never a full URL, never a query string. */
    path: varchar("path", { length: 300 }).notNull().default(""),

    /** Stable id of whatever the event is about: a section, a CTA, a product. */
    targetId: varchar("target_id", { length: 160 }).notNull().default(""),
    /** Human wording for a report, supplied by the markup, not by the user. */
    label: varchar("label", { length: 200 }).notNull().default(""),

    /** Engaged, visible milliseconds. Zero for events that are not durations. */
    engagedMs: integer("engaged_ms").notNull().default(0),

    /** A small, validated bag. Unknown keys are rejected at ingestion. */
    properties: jsonb("properties").$type<Record<string, string | number | boolean>>(),

    classification: varchar("classification", { length: 12 }).$type<TrafficClassification>().notNull().default("visitor"),
    /** Set for a demo article or a zero-value order, so revenue stays honest. */
    isDemo: boolean("is_demo").notNull().default(false),

    /** When it happened in the browser, clamped to a sane window at ingestion. */
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    // One row per delivered event, however many times it is delivered.
    uniqueIndex("analytics_events_event_id_key").on(table.eventId),
    // Every report is "this type, in this window", so the window leads.
    index("analytics_events_occurred_idx").on(table.occurredAt),
    index("analytics_events_type_occurred_idx").on(table.type, table.occurredAt),
    index("analytics_events_path_occurred_idx").on(table.path, table.occurredAt),
    index("analytics_events_target_occurred_idx").on(table.targetId, table.occurredAt),
    index("analytics_events_session_idx").on(table.sessionId),
  ]
)

export const analyticsSessions = pgTable(
  "analytics_sessions",
  {
    /** The browser's session id. Natural key: there is nothing better. */
    id: varchar("id", { length: 64 }).primaryKey(),
    visitorId: varchar("visitor_id", { length: 64 }).notNull(),

    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull(),

    landingPath: varchar("landing_path", { length: 300 }).notNull().default(""),
    exitPath: varchar("exit_path", { length: 300 }).notNull().default(""),

    /** direct | search | referral | social | campaign | unknown */
    source: varchar("source", { length: 20 }).notNull().default("unknown"),
    /** Host only, never a full referring URL. */
    referrerDomain: varchar("referrer_domain", { length: 120 }).notNull().default(""),
    utmSource: varchar("utm_source", { length: 60 }).notNull().default(""),
    utmMedium: varchar("utm_medium", { length: 60 }).notNull().default(""),
    utmCampaign: varchar("utm_campaign", { length: 80 }).notNull().default(""),

    /** desktop | mobile | tablet | unknown. Coarse on purpose. */
    device: varchar("device", { length: 12 }).notNull().default("unknown"),
    browser: varchar("browser", { length: 24 }).notNull().default("unknown"),
    os: varchar("os", { length: 24 }).notNull().default("unknown"),

    pageViews: integer("page_views").notNull().default(0),
    engagedMs: integer("engaged_ms").notNull().default(0),

    /** True when this visitor id was seen before this session began. */
    isReturning: boolean("is_returning").notNull().default(false),
    classification: varchar("classification", { length: 12 }).$type<TrafficClassification>().notNull().default("visitor"),

    createdAt: createdAt(),
  },
  (table) => [
    index("analytics_sessions_started_idx").on(table.startedAt),
    index("analytics_sessions_visitor_idx").on(table.visitorId),
    index("analytics_sessions_last_seen_idx").on(table.lastSeenAt),
  ]
)

/**
 * Pre-computed daily rows, so a report is a small indexed read rather than a
 * scan of every event in the range.
 *
 * `dimension` says what `key` means — one table rather than seven, because
 * every one of them would carry the same five measures and the same date
 * index, and seven tables is seven retention jobs.
 */
export const analyticsDailyAggregates = pgTable(
  "analytics_daily_aggregates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The day in the reporting timezone, not UTC — see the aggregation job. */
    day: date("day").notNull(),
    /** overall | page | section | event | source | device | product | browser | os */
    dimension: varchar("dimension", { length: 16 }).notNull(),
    /** Empty for `overall`; otherwise the path, section id, product slug, … */
    key: varchar("key", { length: 300 }).notNull().default(""),
    classification: varchar("classification", { length: 12 }).$type<TrafficClassification>().notNull().default("visitor"),

    events: integer("events").notNull().default(0),
    sessions: integer("sessions").notNull().default(0),
    visitors: integer("visitors").notNull().default(0),
    pageViews: integer("page_views").notNull().default(0),
    engagedMs: integer("engaged_ms").notNull().default(0),

    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Recomputing a day replaces its rows rather than adding to them.
    uniqueIndex("analytics_daily_key").on(table.day, table.dimension, table.key, table.classification),
    index("analytics_daily_day_idx").on(table.day),
    index("analytics_daily_dimension_idx").on(table.dimension, table.day),
  ]
)
