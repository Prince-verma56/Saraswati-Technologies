import type { Metadata } from "next"
import { AnalyticsSettingsForm } from "@/components/admin/analytics/settings-form"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { retentionSummary } from "@/lib/server/analytics/retention"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

export const instant = false
export const metadata: Metadata = { title: "Analytics settings" }

export default async function AnalyticsSettingsPage() {
  const admin = await requireAdminPage()
  // Reading the reports and deciding what is collected are different rights.
  if (!can(admin, "analytics.manage")) return <AccessDenied what="analytics settings" />

  const { version, ...settings } = await readAnalyticsSettings()
  const storage = await retentionSummary()

  return (
    <>
      <PageHeader
        title="Analytics settings"
        description="What is collected, from whom, and for how long it is kept. Every change is recorded in the audit log."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Analytics" }, { label: "Settings" }]}
      />
      <AnalyticsSettingsForm key={version} initial={settings} version={version} storage={storage} />
    </>
  )
}
