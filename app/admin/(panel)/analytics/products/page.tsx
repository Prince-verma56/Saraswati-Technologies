import type { Metadata } from "next"
import Image from "next/image"
import { RankBars } from "@/components/admin/analytics/charts"
import { DiagnosticsPanel } from "@/components/admin/analytics/diagnostics-panel"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, Badge, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { analyticsDiagnostics, explainEmptyReport } from "@/lib/server/analytics/diagnostics"
import { classificationCounts, productAnalytics } from "@/lib/server/analytics/reports"
import { Figure } from "@/components/admin/analytics/visuals"
import { surface } from "@/components/admin/ui/primitives"
import { getProductImage } from "@/data/catalogue/product-images"
import { cn } from "@/lib/utils"
import { resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Product analytics" }

export default async function ProductAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const params = await searchParams
  const selection = await resolveSelection(params)
  const includeDemo = params.demo === "1"
  const options = { range: selection.range, classification: selection.classification, includeDemo }

  const [products, counts, diagnostics] = await Promise.all([
    productAnalytics(options, 40),
    classificationCounts(selection.range),
    analyticsDiagnostics(selection.range, selection.classification),
  ])

  const byInterest = [...products].sort((a, b) => b.cardClicks + b.detailViews - (a.cardClicks + a.detailViews))
  const byBag = [...products].sort((a, b) => b.addToBag - a.addToBag).filter((row) => row.addToBag > 0)
  const byRate = [...products].filter((row) => row.sessions >= 2).sort((a, b) => b.bagRate - a.bagRate)

  return (
    <>
      <PageHeader
        title="Product analytics"
        description="Which products attract attention, and which of that attention turns into a bag addition or a quote."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Products" }]}
        meta={<Badge tone={includeDemo ? "amber" : "green"}>{includeDemo ? "Including demo articles" : "Real products only"}</Badge>}
      />

      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />

      {products.length === 0 ? (
        <DiagnosticsPanel
          findings={explainEmptyReport(diagnostics, selection.classification, "clicks")}
          diagnostics={diagnostics}
          timezone={selection.timezone}
        />
      ) : (
        <div className="space-y-5">
          {/* Product cards with the real catalogue image: a product is a thing
              somebody recognises by sight, and a row of names is slower to
              read than a row of the products themselves. */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {byInterest.slice(0, 6).map((row) => {
              const image = getProductImage(row.slug)
              const interest = row.cardClicks + row.detailViews
              return (
                <div key={`card-${row.slug}`} className={cn(surface, "flex gap-4 rounded-[1.5rem] p-4")}>
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-[#eef2f8]">
                    {image ? (
                      <Image src={image} alt="" fill sizes="80px" className="object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-[11px] text-muted-foreground">
                        No image
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-ink">{row.title}</p>
                    <Figure value={interest} suffix="interactions" className="mt-1.5 text-[1.5rem]" />
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                      {row.addToBag > 0
                        ? `${row.addToBag} added to the bag — ${row.bagRate}% of the visitors who saw it`
                        : "Not yet added to a bag"}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <Panel title="Most interest" description="Card clicks and detail views together">
              <RankBars
                rows={byInterest.map((row) => ({
                  id: row.slug,
                  label: row.title,
                  value: row.cardClicks + row.detailViews,
                  caption: `${row.cardClicks} card · ${row.detailViews} detail`,
                }))}
                unit="count"
              />
            </Panel>
            <Panel title="Added to bag most" description="Bag additions in this period">
              <RankBars
                rows={byBag.map((row) => ({ id: `${row.slug}-bag`, label: row.title, value: row.addToBag }))}
                unit="count"
              />
            </Panel>
            <Panel title="Best bag rate" description="Share of sessions that added it, where seen twice or more">
              <RankBars
                rows={byRate.map((row) => ({
                  id: `${row.slug}-rate`,
                  label: row.title,
                  value: Math.round(row.bagRate),
                  caption: `${row.addToBag} of ${row.sessions} sessions`,
                }))}
                unit="count"
              />
            </Panel>
          </div>

          <Panel title="Every product" description="Ranked by total interactions">
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[640px] text-left">
                <thead>
                  <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                    <th className="pb-2 font-semibold">Product</th>
                    <th className="pb-2 text-right font-semibold">Card clicks</th>
                    <th className="pb-2 text-right font-semibold">Detail views</th>
                    <th className="pb-2 text-right font-semibold">Sessions</th>
                    <th className="pb-2 text-right font-semibold">Added to bag</th>
                    <th className="pb-2 text-right font-semibold">Quotes</th>
                    <th className="pb-2 text-right font-semibold">Bag rate</th>
                  </tr>
                </thead>
                <tbody>
                  {byInterest.map((row) => (
                    <tr key={row.slug} className="border-b border-[#edf1f7] last:border-0">
                      <td className="py-2.5">
                        <p className="text-[13px] font-medium text-ink">{row.title}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{row.slug}</p>
                      </td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-ink">{row.cardClicks}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.detailViews}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.sessions}</td>
                      <td className="py-2.5 text-right text-[13px] font-semibold tabular-nums text-ink">{row.addToBag}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.quoteRequests}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{row.bagRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            A bag addition here is a <strong className="font-semibold text-ink">click on the bag button</strong>, which
            is intent. A verified purchase is counted only from a payment the provider confirmed, and appears on the
            Conversion Funnel. Demo articles are excluded unless you add <code className="font-mono">?demo=1</code>.
          </p>
        </div>
      )}
    </>
  )
}
