import type { Metadata } from "next"
import { eq } from "drizzle-orm"
import { BusinessIdentityForm } from "@/components/admin/settings/business-identity-form"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { readBusinessIdentity } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Business registration" }

export default async function BusinessRegistrationPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "business_identity.view")) return <AccessDenied what="business registration details" />

  const { version, updatedAt, updatedById, ...identity } = await readBusinessIdentity()
  const updatedBy = updatedById ? await getDb().select({ name: adminUsers.name }).from(adminUsers).where(eq(adminUsers.id, updatedById)) : []

  return (
    <>
      <PageHeader
        title="Business registration & legal identity"
        description="The company's statutory registration identifiers, the record of who checked them, and whether each one appears on the public site."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Settings" }, { label: "Business registration" }]}
      />
      <BusinessIdentityForm
        key={version}
        initial={identity}
        version={version}
        canEdit={can(admin, "business_identity.edit")}
        canManage={can(admin, "business_identity.manage")}
        updatedAt={updatedAt}
        updatedByName={updatedBy[0]?.name ?? null}
      />
    </>
  )
}
