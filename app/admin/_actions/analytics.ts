"use server"

import { z } from "zod"
import { analyticsSettingsSchema } from "@/lib/admin/validation/analytics"
import { adminAction } from "@/lib/server/auth/guards"
import { purgeExpiredAnalytics } from "@/lib/server/analytics/retention"
import { updateAnalyticsSettings } from "@/lib/server/services/settings-service"

const settingsSchema = z.object({ data: analyticsSettingsSchema, version: z.number().int().min(0) })

/**
 * Analytics behaviour.
 *
 * Guarded by `analytics.manage`, not `analytics.view`: these switches decide
 * what is collected about visitors and for how long it is kept, which is a
 * privacy decision rather than a reporting preference. Someone who may read
 * the reports is not thereby entitled to change the retention period.
 *
 * Every change is audited by `writeDocument`, so there is a record of who
 * turned tracking on and when.
 */
export async function updateAnalyticsSettingsAction(input: unknown) {
  return adminAction({ permission: "analytics.manage", schema: settingsSchema, input }, async ({ admin, data }) => {
    await updateAnalyticsSettings(admin, data.data, data.version)
    return { ok: true, message: "Saved. Changes take effect within a few seconds, including for pages already open." }
  })
}

/**
 * Deletes raw events older than the retention period, now.
 *
 * The same work the scheduled purge does, run deliberately. Aggregates are
 * untouched: they hold no individual's activity, which is the point of
 * aggregating.
 */
export async function purgeAnalyticsAction() {
  return adminAction({ permission: "analytics.manage", schema: z.object({}), input: {} }, async ({ admin }) => {
    const result = await purgeExpiredAnalytics(admin)
    return {
      ok: true,
      message:
        result.events === 0 && result.sessions === 0
          ? "Nothing was past its retention period."
          : `Deleted ${result.events} event${result.events === 1 ? "" : "s"} and ${result.sessions} session${result.sessions === 1 ? "" : "s"} past retention.`,
    }
  })
}
