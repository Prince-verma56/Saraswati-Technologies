import type { Metadata } from "next"
import { FunnelChart } from "@/components/admin/analytics/charts"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, Badge, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { classificationCounts, conversionFunnel } from "@/lib/server/analytics/reports"
import { resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Conversion funnel" }

export default async function ConversionFunnelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const params = await searchParams
  const selection = await resolveSelection(params)
  const includeDemo = params.demo === "1"

  const [stages, counts] = await Promise.all([
    conversionFunnel({ range: selection.range, classification: selection.classification, includeDemo }),
    classificationCounts(selection.range),
  ])

  const first = stages[0]?.sessions ?? 0
  const last = stages[stages.length - 1]?.sessions ?? 0
  const overall = first > 0 ? Number(((last / first) * 100).toFixed(2)) : null

  return (
    <>
      <PageHeader
        title="Conversion funnel"
        description="From a product being viewed to money actually received."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Funnel" }]}
        meta={
          <Badge tone={includeDemo ? "amber" : "green"}>
            {includeDemo ? "Including demo orders" : "Real transactions only"}
          </Badge>
        }
      />
      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />

      <div className="space-y-5">
        <Panel
          title="Purchase journey"
          description={
            overall === null
              ? "Counted in distinct sessions reaching each stage"
              : `Counted in distinct sessions reaching each stage · ${overall}% overall`
          }
        >
          <FunnelChart stages={stages} />
        </Panel>

        <Panel title="How this is counted">
          <div className="space-y-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
            <p>
              <strong className="font-semibold text-ink">Each stage counts distinct sessions, never events.</strong> A
              visitor who refreshes the checkout four times is one person at that stage. Counting events would let the
              funnel widen in the middle, which is impossible and is exactly what a naive implementation produces.
            </p>
            <p>
              <strong className="font-semibold text-ink">
                The last two stages are recorded by the server, not the browser.
              </strong>{" "}
              Payment initiated and payment successful are written by the payment service after the provider verified
              the transaction. The public ingestion API refuses these event types outright, so a conversion here cannot
              be manufactured by anything that can send a request.
            </p>
            <p>
              <strong className="font-semibold text-ink">Demo and zero-value orders are excluded by default.</strong> A
              rehearsal is recorded and labelled, never counted as revenue. Add{" "}
              <code className="font-mono">?demo=1</code> to include them when inspecting testing activity.
            </p>
            <p>A refunded order is not retained revenue and is not counted as a successful conversion.</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
