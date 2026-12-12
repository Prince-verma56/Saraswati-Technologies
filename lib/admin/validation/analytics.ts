import { z } from "zod"

/**
 * Administrator-controlled analytics behaviour.
 *
 * Every switch here changes what is collected, so each one is a privacy
 * decision rather than a preference. They live in the database, not in the
 * source, so turning tracking off is an action an owner can take at once
 * rather than a deployment.
 */

export const analyticsSettingsSchema = z
  .object({
    /** The master switch. Off means no event is accepted or recorded at all. */
    enabled: z.boolean(),

    trackPageViews: z.boolean(),
    trackSectionEngagement: z.boolean(),
    trackClicks: z.boolean(),
    trackCommerce: z.boolean(),
    /** Download requests and guide opens on the software download centre. */
    trackDownloads: z.boolean(),
    trackLiveVisitors: z.boolean(),

    /**
     * Whether a visitor must opt in before anything non-essential is collected.
     *
     * On by default. Collecting first and asking later is the arrangement that
     * makes a consent banner meaningless.
     */
    consentRequired: z.boolean(),

    excludeAdmins: z.boolean(),
    excludeLocalhost: z.boolean(),
    excludePreview: z.boolean(),
    excludeBots: z.boolean(),

    /**
     * How long raw events are kept. Aggregates outlive them, which is the
     * point of aggregating: a year-on-year comparison does not need to keep a
     * year of individual page views.
     */
    rawRetentionDays: z.number().int().min(7).max(400),
    aggregateRetentionDays: z.number().int().min(30).max(1825),

    /** IANA zone. Reports are bucketed by day in this zone, not in UTC. */
    reportingTimezone: z.string().trim().min(3).max(60),
    defaultRange: z.enum(["today", "7d", "30d", "90d", "month", "previous-month", "all"]),
  })
  .strict()

export type AnalyticsSettings = z.infer<typeof analyticsSettingsSchema>

/**
 * Defaults chosen to be the quiet, lawful position: tracking on, but nothing
 * non-essential collected until a visitor agrees, staff and bots excluded, and
 * raw events deleted after 90 days.
 */
export const DEFAULT_ANALYTICS_SETTINGS: AnalyticsSettings = {
  enabled: true,
  trackPageViews: true,
  trackSectionEngagement: true,
  trackClicks: true,
  trackCommerce: true,
  trackDownloads: true,
  trackLiveVisitors: true,
  consentRequired: true,
  excludeAdmins: true,
  excludeLocalhost: true,
  excludePreview: true,
  excludeBots: true,
  rawRetentionDays: 90,
  aggregateRetentionDays: 730,
  reportingTimezone: "Asia/Kolkata",
  defaultRange: "30d",
}

export const RANGE_LABELS: Record<AnalyticsSettings["defaultRange"], string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  month: "This month",
  "previous-month": "Previous month",
  all: "All time",
}
