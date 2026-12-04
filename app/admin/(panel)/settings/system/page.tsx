import type { Metadata } from "next"
import Link from "next/link"
import { Activity, ArrowRight } from "lucide-react"
import { SystemSettingsForm } from "@/components/admin/settings/settings-forms"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { readSystemSettings, readSystemSettingsVersion } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "System settings" }

export default async function SystemSettingsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "system_settings.view")) return <AccessDenied what="system settings" />
  const [settings, version] = await Promise.all([readSystemSettings(), readSystemSettingsVersion()])

  return (
    <>
      <PageHeader
        title="System settings"
        description="Module switches for the platform. Live service health has its own page."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Administration" }, { label: "System settings" }]}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <SystemSettingsForm key={version} initial={settings} version={version} canEdit={can(admin, "system_settings.edit")} />

        {/* The status panel that used to sit here now lives on System Health,
            so there is one place that measures the platform rather than two. */}
        {can(admin, "infrastructure.view") && (
          <Panel title="Platform health" description="Database, cache, services and runtime, measured live.">
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              PostgreSQL and Redis connectivity, database size, migration history and runtime configuration are all on the System Health page.
            </p>
            <Button variant="outline" className="mt-4 w-full rounded-lg" render={<Link href="/admin/system-health" />}>
              <Activity className="size-4" /> Open System Health
              <ArrowRight className="size-4" />
            </Button>
          </Panel>
        )}
      </div>
    </>
  )
}
