-- Analytics: first-party visitor intelligence.
--
-- Written by hand rather than generated. `drizzle-kit generate` stamps a new
-- migration with the current clock, and this journal's entries are dated ahead
-- of real time, so a generated migration would sort before the last applied
-- one and be skipped in silence. See brain/infrastructure/MIGRATION-STRATEGY.md.
--
-- Additive only: three new tables, no change to anything that exists.

CREATE TABLE IF NOT EXISTS "analytics_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_id" varchar(64) NOT NULL,
  "type" varchar(40) NOT NULL,
  "session_id" varchar(64) NOT NULL,
  "visitor_id" varchar(64) NOT NULL,
  "path" varchar(300) DEFAULT '' NOT NULL,
  "target_id" varchar(160) DEFAULT '' NOT NULL,
  "label" varchar(200) DEFAULT '' NOT NULL,
  "engaged_ms" integer DEFAULT 0 NOT NULL,
  "properties" jsonb,
  "classification" varchar(12) DEFAULT 'visitor' NOT NULL,
  "is_demo" boolean DEFAULT false NOT NULL,
  "occurred_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- The deduplication mechanism. A beacon is retried and a restored tab replays,
-- so the same event genuinely arrives twice; this is what makes that harmless.
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_events_event_id_key" ON "analytics_events" ("event_id");
CREATE INDEX IF NOT EXISTS "analytics_events_occurred_idx" ON "analytics_events" ("occurred_at");
CREATE INDEX IF NOT EXISTS "analytics_events_type_occurred_idx" ON "analytics_events" ("type","occurred_at");
CREATE INDEX IF NOT EXISTS "analytics_events_path_occurred_idx" ON "analytics_events" ("path","occurred_at");
CREATE INDEX IF NOT EXISTS "analytics_events_target_occurred_idx" ON "analytics_events" ("target_id","occurred_at");
CREATE INDEX IF NOT EXISTS "analytics_events_session_idx" ON "analytics_events" ("session_id");

CREATE TABLE IF NOT EXISTS "analytics_sessions" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "visitor_id" varchar(64) NOT NULL,
  "started_at" timestamp with time zone NOT NULL,
  "last_seen_at" timestamp with time zone NOT NULL,
  "landing_path" varchar(300) DEFAULT '' NOT NULL,
  "exit_path" varchar(300) DEFAULT '' NOT NULL,
  "source" varchar(20) DEFAULT 'unknown' NOT NULL,
  "referrer_domain" varchar(120) DEFAULT '' NOT NULL,
  "utm_source" varchar(60) DEFAULT '' NOT NULL,
  "utm_medium" varchar(60) DEFAULT '' NOT NULL,
  "utm_campaign" varchar(80) DEFAULT '' NOT NULL,
  "device" varchar(12) DEFAULT 'unknown' NOT NULL,
  "browser" varchar(24) DEFAULT 'unknown' NOT NULL,
  "os" varchar(24) DEFAULT 'unknown' NOT NULL,
  "page_views" integer DEFAULT 0 NOT NULL,
  "engaged_ms" integer DEFAULT 0 NOT NULL,
  "is_returning" boolean DEFAULT false NOT NULL,
  "classification" varchar(12) DEFAULT 'visitor' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "analytics_sessions_started_idx" ON "analytics_sessions" ("started_at");
CREATE INDEX IF NOT EXISTS "analytics_sessions_visitor_idx" ON "analytics_sessions" ("visitor_id");
CREATE INDEX IF NOT EXISTS "analytics_sessions_last_seen_idx" ON "analytics_sessions" ("last_seen_at");

CREATE TABLE IF NOT EXISTS "analytics_daily_aggregates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "day" date NOT NULL,
  "dimension" varchar(16) NOT NULL,
  "key" varchar(300) DEFAULT '' NOT NULL,
  "classification" varchar(12) DEFAULT 'visitor' NOT NULL,
  "events" integer DEFAULT 0 NOT NULL,
  "sessions" integer DEFAULT 0 NOT NULL,
  "visitors" integer DEFAULT 0 NOT NULL,
  "page_views" integer DEFAULT 0 NOT NULL,
  "engaged_ms" integer DEFAULT 0 NOT NULL,
  "computed_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Recomputing a day replaces its rows rather than adding to them.
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_daily_key" ON "analytics_daily_aggregates" ("day","dimension","key","classification");
CREATE INDEX IF NOT EXISTS "analytics_daily_day_idx" ON "analytics_daily_aggregates" ("day");
CREATE INDEX IF NOT EXISTS "analytics_daily_dimension_idx" ON "analytics_daily_aggregates" ("dimension","day");
