import type { Metadata } from "next"
import { TrafficChart } from "@/components/admin/analytics/charts"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { Figure, RankedList, StatCard } from "@/components/admin/analytics/visuals"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { displayName, pageName } from "@/lib/analytics/naming"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { isRangeKey } from "@/lib/server/analytics/range-options"
import { growth, previousRange, resolveRange } from "@/lib/server/analytics/ranges"
import {
  classificationCounts,
  dailyTraffic,
  overviewMetrics,
  sectionEngagement,
  topPages,
} from "@/lib/server/analytics/reports"
import type { TrafficClassification } from "@/lib/server/db/schema/analytics"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

/** Per-request: every figure is measured when the page is opened. */
export const instant = false

export const metadata: Metadata = { title: "Analytics overview" }

/** Milliseconds as something a person reads without converting. */
function duration(ms: number): string {
  if (ms <= 0) return "—"
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${seconds % 60}s`
}

function Delta({ value }: { value: number | null }) {
  // No previous data is not "+100%". Saying so is more useful than a number
  // that cannot mean anything.
  if (value === null) return <span className="text-muted-foreground">no earlier data to compare</span>
  const up = value >= 0
  return (
    <span className={up ? "text-[#0f7a4a]" : "text-[#c0183b]"}>
      {up ? "▲" : "▼"} {Math.abs(value)}% vs previous period
    </span>
  )
}

export default async function AnalyticsOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const params = await searchParams
  const settings = await readAnalyticsSettings()

  const rangeKey = isRangeKey(typeof params.range === "string" ? params.range : undefined)
    ? (params.range as "30d")
    : settings.defaultRange
  const classification = (typeof params.traffic === "string" && ["visitor", "internal", "bot"].includes(params.traffic)
    ? params.traffic
    : "visitor") as TrafficClassification

  const range = resolveRange(rangeKey, settings.reportingTimezone)
  const comparison = previousRange(range)
  const options = { range, classification }

  const [metrics, previous, series, pages, sections, counts] = await Promise.all([
    overviewMetrics(options),
    overviewMetrics({ range: comparison, classification }),
    dailyTraffic(options),
    topPages(options, 8),
    sectionEngagement(options, 8),
    classificationCounts(range),
  ])

  const points = series.map((point) => ({
    label: point.day,
    values: [point.visitors, point.sessions, point.pageViews],
  }))

  const engagementRate = metrics.sessions > 0 ? Math.round((metrics.engagedSessions / metrics.sessions) * 100) : 0
  const returningRate = metrics.sessions > 0 ? Math.round((metrics.returningSessions / metrics.sessions) * 100) : 0

  return (
    <>
      <PageHeader
        title="Website intelligence"
        description="How visitors discover, explore and interact with Saraswati Technologies. Anonymous and first-party — nothing is shared with any other service."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Overview" }]}
      />

      <RangeFilter
        current={rangeKey}
        classification={classification}
        counts={counts}
        timezone={settings.reportingTimezone}
        updatedAt={new Date().toLocaleTimeString("en-GB", { timeZone: settings.reportingTimezone, hour: "2-digit", minute: "2-digit" })}
      />

      {metrics.events === 0 ? (
        <Panel title="Nothing recorded yet">
          <div className="space-y-2 py-6 text-center">
            <p className="text-[13.5px] font-medium text-ink">No {classification === "visitor" ? "visitor" : classification} activity in this period.</p>
            <p className="mx-auto max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
              Measurement begins when a visitor accepts the analytics notice on the public site. Nothing is collected
              before that, so a quiet first day is expected rather than a fault.
            </p>
          </div>
        </Panel>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Unique visitors"
              value={metrics.visitors}
              delta={growth(metrics.visitors, previous.visitors)}
              spark={series.map((point) => point.visitors)}
              hint="One person returning next week still counts once."
            />
            <StatCard
              label="Page views"
              value={metrics.pageViews}
              delta={growth(metrics.pageViews, previous.pageViews)}
              spark={series.map((point) => point.pageViews)}
              hint="Pages opened, including repeats."
            />
            <StatCard
              label="Average engaged time"
              value={duration(metrics.avgSessionEngagedMs)}
              delta={growth(metrics.avgSessionEngagedMs, previous.avgSessionEngagedMs)}
              hint="Per visit, counting only time a section was on screen and the visitor active."
            />
            <StatCard
              label="Sessions"
              value={metrics.sessions}
              delta={growth(metrics.sessions, previous.sessions)}
              spark={series.map((point) => point.sessions)}
              hint="A visit. A new one begins after 30 minutes of inactivity."
              href="/admin/analytics/live"
              linkLabel="Open live visitors"
            />
          </div>

          <Panel
            title="Traffic over time"
            description={`${range.label} · bucketed by day in ${settings.reportingTimezone}`}
          >
            <TrafficChart points={points} series={["Visitors", "Sessions", "Page views"]} />
          </Panel>

          <Panel title="Engagement" description="How much of a visit is spent reading rather than passing through">
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Pages per session", value: `${metrics.pagesPerSession}`, note: "Page views divided by sessions." },
                { label: "Engagement rate", value: `${engagementRate}%`, note: "Visits with more than one page, or measured reading time." },
                { label: "Returning visitors", value: `${returningRate}%`, note: "Visits from somebody seen before." },
                { label: "Total engaged time", value: duration(metrics.engagedMs), note: "Summed across every section read." },
              ].map((entry) => (
                <div key={entry.label}>
                  <Figure value={entry.value} className="text-[1.75rem]" />
                  <p className="mt-1.5 text-[13px] font-semibold text-ink">{entry.label}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{entry.note}</p>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Comparison" description={`Against the ${comparison.label.toLowerCase()} of equal length`}>
              <dl className="space-y-3">
                {[
                  { label: "Visitors", current: metrics.visitors, previous: previous.visitors },
                  { label: "Sessions", current: metrics.sessions, previous: previous.sessions },
                  { label: "Page views", current: metrics.pageViews, previous: previous.pageViews },
                  { label: "Engaged time", current: metrics.engagedMs, previous: previous.engagedMs },
                ].map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-3 border-b border-[#edf1f7] pb-3 last:border-0 last:pb-0">
                    <dt className="text-[13px] font-medium text-ink">{row.label}</dt>
                    <dd className="text-right text-[12px]">
                      <Delta value={growth(row.current, row.previous)} />
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>

            <Panel
              title="Where attention goes"
              description="Sections ranked by how long visitors actually spend reading them"
            >
              <RankedList
                rows={sections.map((section) => ({
                  id: section.id,
                  name: displayName(section.id, section.label),
                  value: duration(section.avgEngagedMs),
                  share: (section.engagedMs / Math.max(...sections.map((entry) => entry.engagedMs), 1)) * 100,
                  meta: `reached by ${section.reachPercent}% of this page's visitors`,
                }))}
                emptyMessage="No section has been read long enough to measure yet."
              />
            </Panel>
          </div>

          <Panel title="Top pages" description="Ranked by page views">
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                    <th className="pb-2 font-semibold font-semibold">Page</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Views</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Sessions</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Average engaged</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.map((page) => (
                    <tr key={page.path} className="border-b border-[#edf1f7] last:border-0">
                      <td className="py-2.5">
                        <p className="text-[13px] font-medium text-ink">{pageName(page.path, page.title)}</p>
                        <p className="text-[11.5px] text-muted-foreground">{page.path}</p>
                      </td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-ink">{page.pageViews}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{page.sessions}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">
                        {duration(page.avgEngagedMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  )
}
