import { isRangeKey } from "@/lib/server/analytics/range-options"
import { resolveRange } from "@/lib/server/analytics/ranges"
import type { DateRange } from "@/lib/server/analytics/reports"
import type { TrafficClassification } from "@/lib/server/db/schema/analytics"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

/**
 * The selection every analytics page reads, resolved once.
 *
 * Each page parses the same two query parameters against the same settings;
 * doing it in one place is what keeps the pages agreeing about which window
 * and which traffic they are showing.
 */
export async function resolveSelection(params: Record<string, string | string[] | undefined>): Promise<{
  rangeKey: string
  range: DateRange
  classification: TrafficClassification
  timezone: string
  updatedAt: string
}> {
  const settings = await readAnalyticsSettings()
  const rangeKey = isRangeKey(typeof params.range === "string" ? params.range : undefined)
    ? (params.range as "30d")
    : settings.defaultRange
  const classification = (typeof params.traffic === "string" && ["visitor", "internal", "bot"].includes(params.traffic)
    ? params.traffic
    : "visitor") as TrafficClassification

  return {
    rangeKey,
    range: resolveRange(rangeKey, settings.reportingTimezone),
    classification,
    timezone: settings.reportingTimezone,
    updatedAt: new Date().toLocaleTimeString("en-GB", {
      timeZone: settings.reportingTimezone,
      hour: "2-digit",
      minute: "2-digit",
    }),
  }
}

/** Milliseconds as something a person reads without converting. */
export function duration(ms: number): string {
  if (ms <= 0) return "—"
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}
