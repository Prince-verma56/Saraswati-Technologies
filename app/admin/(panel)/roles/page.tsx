import type { Metadata } from "next"
import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { CreateRoleButton, RoleEditor } from "@/components/admin/roles/role-editor"
import { AccessDenied, Badge, PageHeader, Panel, surface } from "@/components/admin/ui/primitives"
import { ALL_PERMISSIONS } from "@/lib/admin/permissions"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listRoles } from "@/lib/server/services/role-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Roles & permissions" }

export default async function RolesPage({ searchParams }: PageProps<"/admin/roles">) {
  const admin = await requireAdminPage()
  if (!can(admin, "roles.view")) return <AccessDenied what="roles and permissions" />
  const params = await searchParams
  const roles = await listRoles()
  const selected = roles.find((role) => role.id === params.role) ?? roles.find((role) => !role.isSuperAdmin) ?? roles[0]

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Each administrator has one role. Permissions are checked on the server for every page and action."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Roles & permissions" }]}
        actions={can(admin, "roles.create") ? <CreateRoleButton /> : undefined}
      />
      <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label="Roles" className={cn(surface, "h-fit overflow-hidden")}>
          <ul className="divide-y divide-[#edf1f7]">
            {roles.map((role) => {
              const active = role.id === selected?.id
              return (
                <li key={role.id}>
                  <Link href={`/admin/roles?role=${role.id}`} aria-current={active ? "page" : undefined} className={cn("block px-4 py-3 transition-colors", active ? "bg-[#f1f6ff]" : "hover:bg-[#f8faff]")}>
                    <span className="flex items-center gap-2">
                      {role.isSuperAdmin && <ShieldCheck className="size-4 text-brand-violet" />}
                      <span className={cn("text-[13.5px] font-semibold", active ? "text-deep-blue" : "text-ink")}>{role.name}</span>
                      {role.isSystem && (
                        <Badge tone="neutral" dot={false} className="ml-auto">
                          System
                        </Badge>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[12px] text-muted-foreground">
                      {role.isSuperAdmin ? "All permissions" : `${role.permissions.length} of ${ALL_PERMISSIONS.length} permissions`} · {role.userCount} user{role.userCount === 1 ? "" : "s"}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        {selected && (
          <Panel title={selected.name} description={selected.description || undefined}>
            <RoleEditor
              key={`${selected.id}-${selected.permissions.join(",")}-${selected.name}-${selected.description}`}
              role={selected}
              actor={{ isSuperAdmin: admin.isSuperAdmin, permissions: admin.permissions, roleId: admin.role.id }}
              canEdit={can(admin, "roles.edit")}
              canDelete={can(admin, "roles.delete")}
            />
          </Panel>
        )}
      </div>
    </>
  )
}
