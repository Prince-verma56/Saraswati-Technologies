import type { Metadata } from "next"
import { Radio } from "lucide-react"
import { AccessDenied, Badge, Metric, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { LiveRefresher } from "@/components/admin/analytics/live-refresher"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { liveSnapshot } from "@/lib/server/analytics/live"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

/** Measured when the page loads; the client re-requests on an interval. */
export const instant = false

export const metadata: Metadata = { title: "Live visitors" }

export default async function LiveVisitorsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const settings = await readAnalyticsSettings()
  const snapshot = await liveSnapshot()

  return (
    <>
      <PageHeader
        title="Live visitors"
        description="Approximately who is on the site now. A session counts while its page is open and visible, and disappears 90 seconds after the last sign of life."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Live visitors" }]}
        meta={
          <>
            <Badge tone={snapshot.available ? "green" : "amber"}>
              {snapshot.available ? "Live" : "Cache unavailable"}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Checked{" "}
              {snapshot.checkedAt.toLocaleTimeString("en-GB", {
                timeZone: settings.reportingTimezone,
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          </>
        }
      />

      {!settings.trackLiveVisitors && (
        <Panel title="Live counting is switched off">
          <p className="py-4 text-center text-[13px] text-muted-foreground">
            Enable it in Analytics Settings to see who is on the site now.
          </p>
        </Panel>
      )}

      {settings.trackLiveVisitors && (
        <div className="space-y-5">
          <LiveRefresher seconds={25} />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Active now"
              value={snapshot.active}
              icon={<Radio />}
              tone="green"
              hint="Sessions seen in the last 90 seconds. An approximation, not a count of people."
            />
            {snapshot.byDevice.slice(0, 3).map((row) => (
              <Metric key={row.device} label={row.device} value={row.count} tone="blue" hint="Active sessions on this device class." />
            ))}
          </div>

          {!snapshot.available && (
            <Panel title="Redis is not reachable">
              <p className="py-4 text-[13px] leading-relaxed text-muted-foreground">
                Presence is held in Redis with a short expiry, so this panel reads zero while it is unavailable. Nothing
                permanent is affected: every recorded event and session is in PostgreSQL, and the reports are unchanged.
              </p>
            </Panel>
          )}

          <Panel title="Where they are" description="Active sessions by page">
            {snapshot.byPath.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-foreground">
                Nobody is on the site at the moment. This is normal outside business hours and on a quiet day.
              </p>
            ) : (
              <ol className="space-y-2">
                {snapshot.byPath.map((row) => (
                  <li
                    key={row.path}
                    className="flex items-center justify-between gap-3 border-b border-[#edf1f7] pb-2 last:border-0 last:pb-0"
                  >
                    <span className="min-w-0 truncate text-[13px] text-ink">{row.path}</span>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">{row.count}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            No name, e-mail address, phone number or customer identity is shown here, and none is collected. A session is
            an anonymous random identifier that expires on its own. There is no recording of any individual visitor.
          </p>
        </div>
      )}
    </>
  )
}
