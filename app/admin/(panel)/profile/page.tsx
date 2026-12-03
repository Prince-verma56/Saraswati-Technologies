import type { Metadata } from "next"
import { ChangePasswordForm } from "@/components/admin/auth/auth-forms"
import { UserAccessActions } from "@/components/admin/users/user-components"
import { DetailList, PageHeader, Panel } from "@/components/admin/ui/primitives"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { SESSION_POLICY } from "@/lib/server/auth/session"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Profile & security" }

export default async function ProfilePage() {
  const admin = await requireAdminPage()
  return (
    <>
      <PageHeader title="Profile & security" description="Your account, password and signed-in sessions." breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Profile & security" }]} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Change password" description="At least 12 characters. Changing it signs out your other sessions.">
          <ChangePasswordForm />
        </Panel>
        <div className="space-y-4">
          <Panel title="Account">
            <DetailList
              items={[
                { label: "Name", value: admin.user.name },
                { label: "E-mail", value: admin.user.email },
                { label: "Role", value: admin.isSuperAdmin ? "Super Admin" : admin.role.name },
                { label: "Session policy", value: `Signs out after ${SESSION_POLICY.standard.idleSeconds / 3600} h idle (${SESSION_POLICY.persistent.idleSeconds / 86400} days if remembered)` },
              ]}
            />
          </Panel>
          <Panel title="Sessions">
            <UserAccessActions user={{ id: admin.user.id, email: admin.user.email, status: "active" }} isSelf canManage={false} />
          </Panel>
        </div>
      </div>
    </>
  )
}
