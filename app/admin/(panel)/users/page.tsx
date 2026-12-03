import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Users } from "lucide-react"
import { InviteUserButton } from "@/components/admin/users/user-components"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDate, formatRelative, parsePaging } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { roleOptionsFor } from "@/lib/server/services/role-service"
import { listUsers } from "@/lib/server/services/user-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Administrators" }

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdminPage()
  if (!can(admin, "users.view")) return <AccessDenied what="administrator accounts" />
  const params = await searchParams
  const { page, pageSize, q, status, one } = parsePaging(params)
  const [{ items, total }, roles] = await Promise.all([listUsers({ q, status, page, pageSize }), can(admin, "users.create") ? roleOptionsFor(admin) : null])
  const now = new Date()

  return (
    <>
      <PageHeader
        title="Administrators"
        description="Accounts with access to this admin panel. New administrators are invited — there is no public registration."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Administrators" }]}
        actions={roles ? <InviteUserButton roles={roles} autoOpen={one("invite") === "1"} /> : undefined}
      />
      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search name or e-mail"
              filters={[{ name: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "invited", label: "Invited" }, { value: "suspended", label: "Suspended" }] }]}
            />
          </Suspense>
        }
        empty={items.length === 0 ? <EmptyState icon={<Users className="size-5" />} title="No administrators match" description="Try a different search or filter." /> : null}
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/users" params={params} />}
        mobile={items.map((user) => (
          <MobileRow key={user.id} href={`/admin/users/${user.id}`} title={user.name} subtitle={user.email} meta={user.roleName} badge={<StatusBadge status={user.status} />} />
        ))}
      >
        <thead>
          <tr>
            <Th>Administrator</Th>
            <Th>Role</Th>
            <Th>Status</Th>
            <Th>Last sign-in</Th>
            <Th>Created</Th>
            <Th align="right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((user) => (
            <Tr key={user.id}>
              <Td>
                <Link href={`/admin/users/${user.id}`} className="font-semibold text-ink hover:text-primary">
                  {user.name}
                </Link>
                {user.id === admin.user.id && (
                  <Badge tone="violet" dot={false} className="ml-2">
                    You
                  </Badge>
                )}
                <p className="text-[12px] text-muted-foreground">{user.email}</p>
              </Td>
              <Td>
                <span className={user.isSuperAdmin ? "font-semibold text-deep-blue" : undefined}>{user.roleName}</span>
              </Td>
              <Td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={user.status} />
                  {user.pendingRecovery && <Badge tone="amber">Recovery requested</Badge>}
                </div>
              </Td>
              <Td>
                {formatRelative(user.lastLoginAt, now)}
                {user.sessionCount > 0 && <p className="text-[11.5px] text-muted-foreground">{user.sessionCount} active session{user.sessionCount === 1 ? "" : "s"}</p>}
              </Td>
              <Td>{formatDate(user.createdAt)}</Td>
              <Td align="right">
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/users/${user.id}`} />}>
                  Manage
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
