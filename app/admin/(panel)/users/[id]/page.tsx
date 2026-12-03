import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AlertTriangle } from "lucide-react"
import { UserAccessActions, UserProfileForm } from "@/components/admin/users/user-components"
import { AccessDenied, DetailList, PageHeader, Panel, StatusBadge } from "@/components/admin/ui/primitives"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { roleOptionsFor } from "@/lib/server/services/role-service"
import { getUserDetail } from "@/lib/server/services/user-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Administrator" }

function describeAgent(userAgent: string | null) {
  if (!userAgent) return "Unknown device"
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Chrome\//.test(userAgent) ? "Chrome" : /Firefox\//.test(userAgent) ? "Firefox" : /Safari\//.test(userAgent) ? "Safari" : "Browser"
  const os = /Windows/.test(userAgent) ? "Windows" : /Mac OS X/.test(userAgent) ? "macOS" : /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iOS" : /Linux/.test(userAgent) ? "Linux" : ""
  return [browser, os].filter(Boolean).join(" on ")
}

export default async function UserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "users.view")) return <AccessDenied what="administrator accounts" />
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const detail = await getUserDetail(id)
  if (!detail) notFound()
  const { user, sessions, recoveryRequestedAt } = detail
  const isSelf = user.id === admin.user.id
  const targetProtected = user.isSuperAdmin && !admin.isSuperAdmin
  const roles = await roleOptionsFor(admin)
  const now = new Date()

  return (
    <>
      <PageHeader
        title={user.name}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Administrators", href: "/admin/users" }, { label: user.name }]}
        meta={
          <>
            <StatusBadge status={user.status} />
            <span className="text-[13px] text-muted-foreground">{user.email}</span>
          </>
        }
      />
      {recoveryRequestedAt && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-semibold">Password recovery requested {formatRelative(recoveryRequestedAt, now)}.</span> Confirm the request with {user.name} through a trusted channel, then issue a reset link.
          </p>
        </div>
      )}
      {targetProtected && (
        <p className="mb-6 rounded-xl border border-[#e3e8f2] bg-white p-4 text-[13px] text-muted-foreground">This is a Super Admin account. Only another Super Admin can change it.</p>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Profile & role">
            <UserProfileForm
              key={`${user.name}-${user.roleId}`}
              user={{ id: user.id, name: user.name, roleId: user.roleId, isSuperAdmin: user.isSuperAdmin }}
              roles={roles}
              canEdit={can(admin, "users.edit") && !targetProtected}
              isSelf={isSelf}
            />
          </Panel>
          <Panel title="Active sessions" description="Signed-in browsers. Sessions end after inactivity or at their expiry." bodyClassName="p-0">
            {sessions.length === 0 ? (
              <p className="px-5 py-5 text-[13px] text-muted-foreground">No active sessions.</p>
            ) : (
              <ul className="divide-y divide-[#edf1f7]">
                {sessions.map((session, index) => (
                  <li key={index} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[13.5px] font-semibold text-ink">{describeAgent(session.userAgent)}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {session.ipAddress ?? "Unknown address"} · signed in {formatDateTime(session.createdAt)}
                        {session.persistent ? " · remembered" : ""}
                      </p>
                    </div>
                    <p className="text-[12px] text-muted-foreground">Active {formatRelative(session.lastSeenAt, now)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Panel title="Account">
            <DetailList
              items={[
                { label: "Role", value: user.roleName },
                { label: "Status", value: <StatusBadge status={user.status} /> },
                { label: "Last sign-in", value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never" },
                { label: "Password set", value: user.passwordChangedAt ? formatDateTime(user.passwordChangedAt) : "Not yet" },
                { label: "Created", value: formatDateTime(user.createdAt) },
              ]}
            />
          </Panel>
          {!targetProtected && (
            <Panel title="Access">
              <UserAccessActions user={{ id: user.id, email: user.email, status: user.status }} isSelf={isSelf} canManage={can(admin, "users.manage")} />
            </Panel>
          )}
        </aside>
      </div>
    </>
  )
}
