import type { Metadata } from "next"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { classificationCounts, topPages } from "@/lib/server/analytics/reports"
import { pageName } from "@/lib/analytics/naming"
import { duration, resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Pages performance" }

export default async function PagesPerformancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const selection = await resolveSelection(await searchParams)
  const [pages, counts] = await Promise.all([
    topPages({ range: selection.range, classification: selection.classification }, 50),
    classificationCounts(selection.range),
  ])

  return (
    <>
      <PageHeader
        title="Pages performance"
        description="Which pages are read, and how long they hold attention."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Pages" }]}
      />
      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />
      <Panel title="All pages" description="Ranked by page views">
        {pages.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-muted-foreground">No page views recorded in this period.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                  <th className="pb-2 font-semibold font-semibold">Page</th>
                  <th className="pb-2 text-right font-semibold font-semibold">Views</th>
                  <th className="pb-2 text-right font-semibold font-semibold">Sessions</th>
                  <th className="pb-2 text-right font-semibold font-semibold">Avg. engaged</th>
                  <th className="pb-2 text-right font-semibold font-semibold">Total engaged</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((page) => (
                  <tr key={page.path} className="border-b border-[#edf1f7] last:border-0">
                    <td className="py-2.5">
                      <p className="text-[13px] font-medium text-ink">{pageName(page.path, page.title)}</p>
                      <p className="text-[11.5px] text-muted-foreground">{page.path}</p>
                    </td>
                    <td className="py-2.5 text-right text-[13px] font-semibold tabular-nums text-ink">{page.pageViews}</td>
                    <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{page.sessions}</td>
                    <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{duration(page.avgEngagedMs)}</td>
                    <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{duration(page.engagedMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <p className="mt-4 text-[11.5px] leading-relaxed text-muted-foreground">
        Page views count every opening, including refreshes. Sessions count distinct visits. Engaged time is summed from
        the sections on each page, so it measures attention rather than the time between opening and leaving.
      </p>
    </>
  )
}
