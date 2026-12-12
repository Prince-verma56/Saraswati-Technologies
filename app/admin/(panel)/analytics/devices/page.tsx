import type { Metadata } from "next"
import { ShareDonut } from "@/components/admin/analytics/visuals"
import { RangeFilter } from "@/components/admin/analytics/range-filter"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { classificationCounts, sessionBreakdown } from "@/lib/server/analytics/reports"
import { resolveSelection } from "../_shared"

export const instant = false
export const metadata: Metadata = { title: "Visitor devices" }

export default async function VisitorDevicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const admin = await requireAdminPage()
  if (!can(admin, "analytics.view")) return <AccessDenied what="analytics" />

  const selection = await resolveSelection(await searchParams)
  const options = { range: selection.range, classification: selection.classification }
  const [devices, browsers, operating, counts] = await Promise.all([
    sessionBreakdown(options, "device"),
    sessionBreakdown(options, "browser"),
    sessionBreakdown(options, "os"),
    classificationCounts(selection.range),
  ])

  return (
    <>
      <PageHeader
        title="Visitor devices"
        description="Coarse device categories, derived on the server from the user-agent every browser already sends."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Devices" }]}
      />
      <RangeFilter
        current={selection.rangeKey}
        classification={selection.classification}
        counts={counts}
        timezone={selection.timezone}
        updatedAt={selection.updatedAt}
      />
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Device" description="Desktop, mobile or tablet">
          <ShareDonut
            slices={devices.map((row) => ({ key: row.key, label: row.key.charAt(0).toUpperCase() + row.key.slice(1), value: row.sessions }))}
            total={devices.reduce((sum, row) => sum + row.sessions, 0)}
            unit="sessions"
            emptyMessage="No visits recorded in this period."
          />
        </Panel>
        <Panel title="Browser">
          <ShareDonut
            slices={browsers.map((row) => ({ key: row.key, label: row.key.charAt(0).toUpperCase() + row.key.slice(1), value: row.sessions }))}
            total={browsers.reduce((sum, row) => sum + row.sessions, 0)}
            unit="sessions"
            emptyMessage="No visits recorded in this period."
          />
        </Panel>
        <Panel title="Operating system">
          <ShareDonut
            slices={operating.map((row) => ({ key: row.key, label: row.key.charAt(0).toUpperCase() + row.key.slice(1), value: row.sessions }))}
            total={operating.reduce((sum, row) => sum + row.sessions, 0)}
            unit="sessions"
            emptyMessage="No visits recorded in this period."
          />
        </Panel>
      </div>
      <p className="mt-4 text-[11.5px] leading-relaxed text-muted-foreground">
        The user-agent string is read to derive these three words and is then discarded — it is never stored. Nothing is
        combined to identify a device: no screen metrics, no fonts, no canvas, no audio. This is a category, not a
        fingerprint.
      </p>
    </>
  )
}
