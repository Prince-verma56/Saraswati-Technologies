import type { Metadata } from "next"
import { RankBars } from "@/components/admin/analytics/charts"
import { DiagnosticsPanel } from "@/components/admin/analytics/diagnostics-panel"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { Figure, ShareDonut, StatCard } from "@/components/admin/analytics/visuals"
import { AccessDenied, PageHeader, Panel, surface } from "@/components/admin/ui/primitives"
import { PLATFORM_LABELS, isDownloadPlatform } from "@/lib/downloads/format"
import { analyticsDiagnostics, explainEmptyReport } from "@/lib/server/analytics/diagnostics"
import { classificationCounts, downloadAnalytics } from "@/lib/server/analytics/reports"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { cn } from "@/lib/utils"
import { resolveSelection } from "../_shared"

/**
 * Software download reporting.
 *
 * ## The sentence this page exists to keep saying
 *
 * Nothing here is a completed download. A package is transferred by Google
 * Drive and a PDF is written by the browser's download manager; neither tells
 * this application anything. What is counted is what this site can actually
 * observe — a button pressed, and a visitor continuing to the host — and both
 * columns are named for what they are, in the table and underneath it.
 *
 * The temptation to put "Downloads: 412" at the top of this page is exactly
 * why the note at the bottom is not optional.
 */

export const instant = false
export const metadata: Metadata = { title: "Software download analytics" }

export default async function DownloadAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const params = await searchParams
  const selection = await resolveSelection(params)
  const options = { range: selection.range, classification: selection.classification }

  const [report, counts, diagnostics] = await Promise.all([
    downloadAnalytics(options, 40),
    classificationCounts(selection.range),
    analyticsDiagnostics(selection.range, selection.classification),
  ])

  const nothing =
    report.totals.requests === 0 &&
    report.totals.redirects === 0 &&
    report.totals.documentOpens === 0 &&
    report.totals.documentDownloads === 0

  const platformLabel = (value: string) => (isDownloadPlatform(value) ? PLATFORM_LABELS[value] : value)
  const continuation =
    report.totals.requests > 0 ? Math.round((report.totals.redirects / report.totals.requests) * 100) : 0

  return (
    <>
      <PageHeader
        title="Software downloads"
        description="How the download centre is used: which packages are asked for, how Windows interest compares with macOS, and which guides get read."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Software downloads" }]}
      />

      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />

      {nothing ? (
        <DiagnosticsPanel
          findings={explainEmptyReport(diagnostics, selection.classification, "clicks")}
          diagnostics={diagnostics}
          timezone={selection.timezone}
        />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Download requests"
              value={report.totals.requests}
              hint="Download buttons pressed. Intent, not a transfer."
            />
            <StatCard
              label="Continued to Google Drive"
              value={report.totals.redirects}
              hint={`${continuation}% of requests went on to the host — the last step this site can see.`}
            />
            <StatCard label="Guides opened" value={report.totals.documentOpens} hint="Previews and new-tab opens of a PDF guide." />
            <StatCard
              label="Guide downloads requested"
              value={report.totals.documentDownloads}
              hint="Download actions on a guide. The browser handles the file itself."
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel title="Most requested packages" description="Download button presses in this period">
              <RankBars
                rows={report.packages.map((row) => ({
                  id: row.slug,
                  label: row.title,
                  value: row.requests,
                  caption: `${row.redirects} continued · ${row.sessions} session${row.sessions === 1 ? "" : "s"}`,
                }))}
                unit="count"
              />
            </Panel>

            <Panel title="Windows versus macOS" description="Share of download requests by operating system">
              {report.byPlatform.length > 0 ? (
                <ShareDonut
                  slices={report.byPlatform.map((row) => ({ key: row.platform, label: platformLabel(row.platform), value: row.requests }))}
                  total={report.byPlatform.reduce((sum, row) => sum + row.requests, 0)}
                  unit="requests"
                />
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No download requests carried a platform in this period.</p>
              )}
            </Panel>
          </div>

          {report.packages.length > 0 && (
            <Panel title="Every package" description="Ranked by requests">
              <div className="-mx-5 overflow-x-auto px-5">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                      <th className="pb-2 font-semibold">Package</th>
                      <th className="pb-2 font-semibold">System</th>
                      <th className="pb-2 text-right font-semibold">Requests</th>
                      <th className="pb-2 text-right font-semibold">Continued</th>
                      <th className="pb-2 text-right font-semibold">Sessions</th>
                      <th className="pb-2 text-right font-semibold">Continued %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.packages.map((row) => (
                      <tr key={row.slug} className="border-b border-[#edf1f7] last:border-0">
                        <td className="py-2.5">
                          <p className="text-[13px] font-medium text-ink">{row.title}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{row.slug}</p>
                        </td>
                        <td className="py-2.5 text-[13px] text-muted-foreground">{row.platform ? platformLabel(row.platform) : "—"}</td>
                        <td className="py-2.5 text-right text-[13px] font-semibold tabular-nums text-ink">{row.requests}</td>
                        <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.redirects}</td>
                        <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.sessions}</td>
                        <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.continuationRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Installation guides" description="Opens and download actions per document">
              {report.documents.length > 0 ? (
                <ul className="divide-y divide-[#edf1f7]">
                  {report.documents.map((row) => (
                    <li key={row.slug} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{row.title}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{row.slug}</p>
                      </div>
                      <div className="flex shrink-0 items-baseline gap-5 text-right">
                        <Figure value={row.opens} suffix="opened" className="text-[1.25rem]" />
                        <Figure value={row.downloads} suffix="downloads asked" className="text-[1.25rem]" />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No guide was opened in this period.</p>
              )}
            </Panel>

            <Panel title="Popular resource categories" description="Interactions by the shelf a resource is filed under">
              {report.byCategory.length > 0 ? (
                <RankBars
                  rows={report.byCategory.map((row) => ({ id: row.category, label: row.category, value: row.events }))}
                  unit="count"
                />
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">No categorised interactions in this period.</p>
              )}
            </Panel>
          </div>

          <div className={cn(surface, "p-5")}>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-ink">What these numbers are not.</strong> No figure on this page counts a completed
              download. A package is transferred by Google Drive and a PDF is saved by the visitor&rsquo;s own browser; neither reports back
              to this site, and no honest dashboard can pretend otherwise.{" "}
              <strong className="font-semibold text-ink">Requests</strong> are presses of a Download button, and{" "}
              <strong className="font-semibold text-ink">Continued</strong> is the visitor going on to the host — the last thing this
              application can observe. Interest in a package is well measured here; whether somebody ended up with the file is not.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
