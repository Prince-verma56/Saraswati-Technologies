import type { Metadata } from "next"
import { CompanySettingsForm } from "@/components/admin/settings/settings-forms"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { formatDateTime } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { readCompanySettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Contact details" }

export default async function ContactSettingsPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "contact_settings.view")) return <AccessDenied what="contact settings" />
  const { version, updatedAt, ...settings } = await readCompanySettings()
  return (
    <>
      <PageHeader
        title="Contact details"
        description="One source of truth for the address, phone numbers, e-mail, WhatsApp and social profiles shown site-wide. Changes are live on save."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Settings" }, { label: "Contact details" }]}
        meta={updatedAt ? <span className="text-xs text-muted-foreground">Last updated {formatDateTime(updatedAt)}</span> : undefined}
      />
      <CompanySettingsForm key={`${version}`} mode="contact" initial={settings} version={version} media={{}} canEdit={can(admin, "contact_settings.edit")} canUpload={false} />
    </>
  )
}
