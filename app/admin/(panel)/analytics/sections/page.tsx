import type { Metadata } from "next"
import { RankedList, ShareDonut, StatCard } from "@/components/admin/analytics/visuals"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { displayName, pageName } from "@/lib/analytics/naming"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { isRangeKey } from "@/lib/server/analytics/range-options"
import { resolveRange } from "@/lib/server/analytics/ranges"
import { classificationCounts, sectionEngagement } from "@/lib/server/analytics/reports"
import type { TrafficClassification } from "@/lib/server/db/schema/analytics"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

export const instant = false

export const metadata: Metadata = { title: "Section engagement" }

function duration(ms: number): string {
  if (ms <= 0) return "—"
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export default async function SectionEngagementPage({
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
  const [sections, counts] = await Promise.all([
    sectionEngagement({ range, classification }, 40),
    classificationCounts(range),
  ])

  const byTotal = [...sections].sort((a, b) => b.engagedMs - a.engagedMs)
  const byAverage = [...sections].sort((a, b) => b.avgEngagedMs - a.avgEngagedMs)

  return (
    <>
      <PageHeader
        title="Section engagement"
        description="How long each part of a page actually held attention — measured only while it was on screen, the tab was visible and the visitor was active."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Section engagement" }]}
      />

      <RangeFilter
        current={rangeKey}
        classification={classification}
        counts={counts}
        timezone={settings.reportingTimezone}
        updatedAt={new Date().toLocaleTimeString("en-GB", {
          timeZone: settings.reportingTimezone,
          hour: "2-digit",
          minute: "2-digit",
        })}
      />

      {!settings.trackSectionEngagement && (
        <Panel title="Section engagement is switched off">
          <p className="py-4 text-center text-[13px] text-muted-foreground">
            Enable it in Analytics Settings to collect this.
          </p>
        </Panel>
      )}

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Sections measured" value={sections.length} hint="Marked areas that held attention in this period." />
          <StatCard
            label="Total reading time"
            value={duration(sections.reduce((sum, entry) => sum + entry.engagedMs, 0))}
            hint="Summed across every section view."
          />
          <StatCard
            label="Most engaging"
            value={byAverage[0] ? displayName(byAverage[0].id, byAverage[0].label) : "—"}
            hint="Longest average time per visitor who reached it."
            className="[&_p:first-of-type+div>p]:text-[1.4rem]"
          />
          <StatCard
            label="Deepest reach"
            value={`${Math.max(...sections.map((entry) => entry.reachPercent), 0)}%`}
            hint="The furthest a section is seen by this page's visitors."
          />
        </div>

        <Panel
          title="Share of attention"
          description="How the reading time on this site divides between its sections"
        >
          <ShareDonut
            slices={byTotal.map((section) => ({
              key: section.id,
              label: displayName(section.id, section.label),
              value: section.engagedMs,
            }))}
            total={byTotal.reduce((sum, section) => sum + section.engagedMs, 0)}
            unit="ms read"
            emptyMessage="No section has been read long enough to measure in this period."
          />
          <p className="mt-4 border-t border-[#edf1f7] pt-3 text-[11.5px] leading-relaxed text-muted-foreground">
            Shares are of measured reading time, not of the page. Two sections can be half-visible at once and both
            clocks run, so these add up to the attention that was measured rather than to time on the page.
          </p>
        </Panel>

        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title="Most engaging sections" description="By total engaged time across all visitors">
            <RankedList
              rows={byTotal.map((section) => ({
                id: section.id,
                name: displayName(section.id, section.label),
                value: duration(section.engagedMs),
                share: (section.engagedMs / Math.max(...byTotal.map((entry) => entry.engagedMs), 1)) * 100,
                meta: `${section.sessions} ${section.sessions === 1 ? "visitor" : "visitors"} on ${pageName(section.path)}`,
              }))}
              emptyMessage="No section has been read long enough to measure in this period."
            />
          </Panel>

          <Panel title="Holds attention longest" description="Average engaged time per session that reached it">
            <RankedList
              rows={byAverage.map((section) => ({
                id: `${section.id}-avg`,
                name: displayName(section.id, section.label),
                value: duration(section.avgEngagedMs),
                share: (section.avgEngagedMs / Math.max(...byAverage.map((entry) => entry.avgEngagedMs), 1)) * 100,
                meta: `reached by ${section.reachPercent}% of this page's visitors`,
              }))}
              emptyMessage="Nothing measured in this period."
            />
          </Panel>
        </div>

        <Panel title="Every section" description="Ranked by total engaged time">
          {sections.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              No section engagement recorded in this period.
            </p>
          ) : (
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[660px] text-left">
                <thead>
                  <tr className="border-b border-[#edf1f7] text-[11.5px] font-semibold text-muted-foreground">
                    <th className="pb-2 font-semibold font-semibold">Section</th>
                    <th className="pb-2 font-semibold font-semibold">Page</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Views</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Sessions</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Reach</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Avg. engaged</th>
                    <th className="pb-2 text-right font-semibold font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {byTotal.map((section) => (
                    <tr key={section.id} className="border-b border-[#edf1f7] last:border-0">
                      <td className="py-2.5">
                        <p className="text-[13px] font-medium text-ink">{displayName(section.id, section.label)}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{section.id}</p>
                      </td>
                      <td className="py-2.5 text-[12.5px] text-muted-foreground">{pageName(section.path)}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{section.views}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">{section.sessions}</td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-muted-foreground">
                        {section.reachPercent}%
                      </td>
                      <td className="py-2.5 text-right text-[13px] tabular-nums text-ink">{duration(section.avgEngagedMs)}</td>
                      <td className="py-2.5 text-right text-[13px] font-semibold tabular-nums text-ink">
                        {duration(section.engagedMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="How these numbers are made">
          <div className="space-y-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
            <p>
              <strong className="font-semibold text-ink">Engaged time</strong> accrues only while at least half the
              section is in the viewport, the browser tab is visible, and the visitor has moved, scrolled, typed or
              touched within the last 30 seconds. It stops the instant any of those stops — so a tab left open over
              lunch adds nothing.
            </p>
            <p>
              <strong className="font-semibold text-ink">Reach</strong> is the share of the sessions that viewed this
              page which scrolled far enough to see this section. It is the number to read for drop-off down a page.
            </p>
            <p>
              <strong className="font-semibold text-ink">Section times do not sum to time on page.</strong> On a tall
              screen two sections can both be half-visible, and both clocks run. Attributing every moment to exactly one
              section would mean inventing a rule for picking a winner, and every such rule is arbitrary — so the
              overlap is left visible here rather than hidden by a fudge.
            </p>
            <p>A view under one second is treated as a scroll passing through, not attention, and is discarded.</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
