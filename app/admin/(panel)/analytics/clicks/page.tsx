import type { Metadata } from "next"
import Link from "next/link"
import { ActivityFeed } from "@/components/admin/analytics/activity-feed"
import { DiagnosticsPanel } from "@/components/admin/analytics/diagnostics-panel"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { RankedList, ShareDonut, StatCard } from "@/components/admin/analytics/visuals"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { analyticsDiagnostics, explainEmptyReport } from "@/lib/server/analytics/diagnostics"
import {
  actionRanking,
  classificationCounts,
  clickAnalytics,
  eventTypeTotals,
  interactionPairs,
  mostOpenedProducts,
} from "@/lib/server/analytics/reports"
import { displayName, interactionFamily, pageName, type InteractionFamily } from "@/lib/analytics/naming"
import { resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Interactions" }

export default async function ClickAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const selection = await resolveSelection(await searchParams)
  const options = { range: selection.range, classification: selection.classification }

  const [clicks, counts, totals, pairs, actions, products, diagnostics] = await Promise.all([
    clickAnalytics(options, 40),
    classificationCounts(selection.range),
    eventTypeTotals(options),
    interactionPairs(options),
    actionRanking(options),
    mostOpenedProducts(options, 8),
    analyticsDiagnostics(selection.range, selection.classification),
  ])

  const totalClicks = (totals.cta_click ?? 0) + (totals.cart_add ?? 0)

  // When the selected class is empty but another holds data, say so plainly
  // rather than showing four zeros and letting somebody conclude the tracking
  // is broken.
  const otherClasses = (["visitor", "internal", "bot"] as const).filter(
    (key) => key !== selection.classification && counts[key] > 0
  )
  const elsewhere =
    totalClicks === 0 && otherClasses.length > 0
      ? { key: otherClasses[0]!, count: counts[otherClasses[0]!] }
      : null
  const topClicks = Math.max(...clicks.map((row) => row.clicks), 1)

  // Grouped by what the visitor was doing, not by the taxonomy's event names.
  const families = new Map<InteractionFamily, number>()
  for (const pair of pairs) {
    const family = interactionFamily(pair.type, pair.targetId)
    families.set(family, (families.get(family) ?? 0) + pair.count)
  }
  const familyTotal = [...families.values()].reduce((sum, value) => sum + value, 0)

  return (
    <>
      <PageHeader
        title="Interactions"
        description="What visitors actually do: which products they open, which calls to action they use, and what reaches the bag."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Interactions" }]}
      />

      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />

      {elsewhere && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#cfe0ff] bg-[#e9f1ff] px-4 py-3">
          <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[#1559d6]">
            <strong className="font-semibold">Nothing from real visitors in this period.</strong> There {elsewhere.count === 1 ? "is" : "are"}{" "}
            {elsewhere.count} {elsewhere.key} {elsewhere.count === 1 ? "event" : "events"} — your own browsing counts as
            internal while you are signed in or on localhost.
          </p>
          <Link
            href={`/admin/analytics/clicks?range=${selection.rangeKey}&traffic=${elsewhere.key}`}
            className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Show {elsewhere.key} activity
          </Link>
        </div>
      )}

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Tracked clicks"
            value={totalClicks}
            hint="Calls to action and bag additions in this period."
          />
          <StatCard
            label="Products opened"
            value={totals.product_view ?? 0}
            hint="A product card or detail page opened."
            href="/admin/analytics/products"
            linkLabel="Open product analytics"
          />
          <StatCard
            label="Added to the bag"
            value={totals.cart_add ?? 0}
            hint="Intent, not a purchase. A sale is counted only from a verified payment."
          />
          <StatCard
            label="Reached checkout"
            value={totals.checkout_start ?? 0}
            hint="Sessions that got as far as the payment step."
            href="/admin/analytics/funnel"
            linkLabel="Open the conversion funnel"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
          <Panel title="Most used" description="Ranked by clicks in the selected period">
            <RankedList
              rows={clicks.map((row) => ({
                id: row.id,
                name: displayName(row.id, row.label),
                value: `${row.clicks}`,
                share: (row.clicks / topClicks) * 100,
                meta: `${row.sessions} ${row.sessions === 1 ? "session" : "sessions"} on ${pageName(row.path)}`,
              }))}
              emptyMessage="No tracked element has been clicked in this period."
            />
          </Panel>

          <Panel title="Where the interest goes" description="Every interaction, grouped by what the visitor was doing">
            <ShareDonut
              slices={[...families].map(([label, value]) => ({ key: label, label, value }))}
              total={familyTotal}
              unit="actions"
              emptyMessage="No interactions recorded in this period, so there is nothing to divide up yet."
            />
          </Panel>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Panel
            title="What visitors do most"
            description="Every tracked action, ranked. Page views are left out — every visit makes several"
          >
            <RankedList
              rows={actions.map((action) => ({
                id: action.key,
                name: action.label,
                value: `${action.count}`,
                share: (action.count / Math.max(...actions.map((entry) => entry.count), 1)) * 100,
                meta: `${action.meaning} · ${action.sessions} ${action.sessions === 1 ? "session" : "sessions"}`,
              }))}
              emptyMessage="No actions recorded in this period."
            />
          </Panel>

          <Panel title="Most opened products" description="Ranked by how often a product card or page was opened">
            <RankedList
              rows={products.map((product) => ({
                id: product.slug,
                name: product.title,
                value: `${product.opens}`,
                share: (product.opens / Math.max(...products.map((entry) => entry.opens), 1)) * 100,
                meta: `${product.sessions} ${product.sessions === 1 ? "visitor" : "visitors"}`,
              }))}
              emptyMessage="No product has been opened in this period."
            />
          </Panel>
        </div>

        <ActivityFeed intervalSeconds={5} classification={selection.classification} />

        {totalClicks === 0 && (
          <DiagnosticsPanel findings={explainEmptyReport(diagnostics, selection.classification, "clicks")} diagnostics={diagnostics} timezone={selection.timezone} />
        )}

        {clicks.length > 0 && (
          <Panel
            title="Technical detail"
            description="The identifiers behind the names above, for checking that an element is marked up as intended"
          >
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[460px] text-left">
                <thead>
                  <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                    <th className="pb-2 font-semibold font-semibold">Element</th>
                    <th className="pb-2 font-semibold font-semibold">Identifier</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Clicks</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Sessions</th>
                  </tr>
                </thead>
                <tbody>
                  {clicks.map((row) => (
                    <tr key={row.id} className="border-b border-[#edf1f7] last:border-0">
                      <td className="py-2.5 text-[13px] font-medium text-ink">{displayName(row.id, row.label)}</td>
                      <td className="py-2.5 font-mono text-[11px] text-muted-foreground">{row.id}</td>
                      <td className="py-2.5 text-right text-[13px] font-semibold tabular-nums text-ink">{row.clicks}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.sessions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )}
      </div>
    </>
  )
}
