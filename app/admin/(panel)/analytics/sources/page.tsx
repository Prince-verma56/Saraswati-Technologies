import type { Metadata } from "next"
import { ShareDonut, StatCard } from "@/components/admin/analytics/visuals"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { classificationCounts, sessionBreakdown } from "@/lib/server/analytics/reports"
import { resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Traffic & sources" }

const SOURCE_MEANING: Record<string, string> = {
  direct: "Typed the address, used a bookmark, or came from a link that sent no referrer",
  search: "A search engine",
  social: "A social network or messaging app",
  referral: "A link on another website",
  campaign: "A link tagged with UTM parameters",
  unknown: "The referrer could not be read",
}

export default async function TrafficSourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const selection = await resolveSelection(await searchParams)
  const options = { range: selection.range, classification: selection.classification }
  const [sources, counts] = await Promise.all([sessionBreakdown(options, "source"), classificationCounts(selection.range)])
  const total = sources.reduce((sum, row) => sum + row.sessions, 0)

  return (
    <>
      <PageHeader
        title="Traffic & sources"
        description="Where visits come from. Only the referring site's host is kept — never the page they came from, which can carry somebody's search query."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Traffic & sources" }]}
      />
      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sessions" value={total} hint="Visits in the selected period." />
        <StatCard
          label="Largest source"
          value={sources[0] ? sources[0].key.charAt(0).toUpperCase() + sources[0].key.slice(1) : "—"}
          hint={sources[0] ? `${sources[0].sessions} of ${total} sessions` : "Nothing recorded yet."}
        />
        <StatCard
          label="Search and social"
          value={sources.filter((r) => r.key === "search" || r.key === "social").reduce((sum, r) => sum + r.sessions, 0)}
          hint="Sessions that arrived from a search engine or a social network."
        />
        <StatCard
          label="Direct"
          value={sources.find((r) => r.key === "direct")?.sessions ?? 0}
          hint="A typed address, a bookmark, or a link that sent no referrer."
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Where visits come from" description="Every session in this period, by how the visitor arrived">
          <ShareDonut
            slices={sources.map((row) => ({
              key: row.key,
              label: row.key.charAt(0).toUpperCase() + row.key.slice(1),
              value: row.sessions,
            }))}
            total={total}
            unit="sessions"
            emptyMessage="No visits recorded in this period, so there is nothing to attribute yet."
          />
        </Panel>
        <Panel title="What each one means">
          <dl className="space-y-3">
            {Object.entries(SOURCE_MEANING).map(([key, meaning]) => (
              <div key={key} className="border-b border-[#edf1f7] pb-3 last:border-0 last:pb-0">
                <dt className="text-[13px] font-semibold capitalize text-ink">{key}</dt>
                <dd className="text-[12.5px] leading-relaxed text-muted-foreground">{meaning}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <p className="mt-4 text-[11.5px] leading-relaxed text-muted-foreground">
        A tagged campaign link always wins over the referring site, because that is the one case where you have told us
        the answer yourself. Geographic location is not collected: it would need either a stored IP address or a paid
        lookup service, and both are deliberately out.
      </p>
    </>
  )
}
