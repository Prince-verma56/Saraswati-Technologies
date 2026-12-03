import type { Metadata } from "next"
import { CompanySettingsForm } from "@/components/admin/settings/settings-forms"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { formatDateTime } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { readCompanySettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Company information" }

export default async function CompanySettingsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "contact_settings.view")) return <AccessDenied what="company settings" />
  const { version, updatedAt, ...settings } = await readCompanySettings()
  const media = await getMediaSummaries([settings.logo ?? "", settings.secondaryLogo ?? ""])
  return (
    <>
      <PageHeader
        title="Company information"
        description="Name, logos, descriptions and footer details used across the website."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Settings" }, { label: "Company information" }]}
        meta={updatedAt ? <span className="text-xs text-muted-foreground">Last updated {formatDateTime(updatedAt)}</span> : undefined}
      />
      <CompanySettingsForm key={`${version}`} mode="company" initial={settings} version={version} media={Object.fromEntries(media)} canEdit={can(admin, "contact_settings.edit")} canUpload={can(admin, "media.create")} />
    </>
  )
}
