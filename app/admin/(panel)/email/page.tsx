import type { Metadata } from "next"
import { EmailWorkbench } from "@/components/admin/email/email-workbench"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listDeliveryLog, listEmailTemplates, mailStatus } from "@/lib/server/services/email-admin-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "E-mail" }

export default async function EmailPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "email.view")) return <AccessDenied what="e-mail" />

  const [templates, log] = await Promise.all([
    listEmailTemplates().catch(() => []),
    listDeliveryLog(40).catch(() => []),
  ])

  return (
    <>
      <PageHeader
        title="E-mail"
        description="Every transactional message the site can send: what it says, whether it is switched on, a preview rendered with sample data, a test send, and the delivery log."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "E-mail" }]}
      />
      <EmailWorkbench
        templates={templates}
        log={log}
        status={mailStatus()}
        canEdit={can(admin, "email.edit")}
        canSend={can(admin, "email.manage")}
      />
    </>
  )
}
