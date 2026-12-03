import type { Metadata } from "next"
import { SystemSettingsForm } from "@/components/admin/settings/settings-forms"
import { AccessDenied, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { readSystemSettings, readSystemSettingsVersion } from "@/lib/server/services/settings-service"
import { getSystemStatus } from "@/lib/server/services/system-status"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "System settings" }

const STATE_STYLES = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-destructive",
  off: "bg-[#c3ccdb]",
} as const

export default async function SystemSettingsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "system_settings.view")) return <AccessDenied what="system settings" />
  const [settings, version, status] = await Promise.all([readSystemSettings(), readSystemSettingsVersion(), getSystemStatus()])
  return (
    <>
      <PageHeader
        title="System settings"
        description="Module switches and the live status of the platform services."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Settings" }, { label: "System" }]}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <SystemSettingsForm key={version} initial={settings} version={version} canEdit={can(admin, "system_settings.edit")} />
        <Panel title="Platform status" description="Checked when this page loads.">
          <ul className="space-y-3">
            {status.map((item) => (
              <li key={item.label} className="flex items-start gap-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", STATE_STYLES[item.state])} aria-hidden="true" />
                <div>
                  <p className="text-[13px] font-semibold text-ink">
                    {item.label}
                    <span className="sr-only"> — {item.state}</span>
                  </p>
                  <p className="text-[12.5px] text-muted-foreground">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}
