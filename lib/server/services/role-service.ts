import "server-only"
import { asc, count, eq } from "drizzle-orm"
import { slugify } from "@/lib/admin/validation/editorial"
import { isSensitivePermission, type PermissionKey } from "@/lib/admin/permissions"
import { recordAudit } from "../audit"
import { getDb } from "../db/client"
import { adminRolePermissions, adminRoles, adminUsers } from "../db/schema"
import { ActionError, isUniqueViolation } from "../errors"
import type { AdminContext } from "../auth/guards"
import { assertCanGrantPermissions } from "../auth/policy"
import { loadPermissions } from "../auth/session"

export interface RoleSummary {
  id: string
  key: string
  name: string
  description: string
  isSystem: boolean
  isSuperAdmin: boolean
  userCount: number
  permissions: PermissionKey[]
}

export async function listRoles(): Promise<RoleSummary[]> {
  const db = getDb()
  const [roles, counts, grants] = await Promise.all([
    db.select().from(adminRoles).orderBy(asc(adminRoles.createdAt)),
    db.select({ roleId: adminUsers.roleId, value: count() }).from(adminUsers).groupBy(adminUsers.roleId),
    db.select().from(adminRolePermissions),
  ])
  return roles
    .map((role) => ({
      id: role.id,
      key: role.key,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      isSuperAdmin: role.isSuperAdmin,
      userCount: counts.find((row) => row.roleId === role.id)?.value ?? 0,
      permissions: grants.filter((grant) => grant.roleId === role.id).map((grant) => grant.permissionKey as PermissionKey),
    }))
    .sort((a, b) => Number(b.isSuperAdmin) - Number(a.isSuperAdmin) || Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name))
}

function diff(before: PermissionKey[], after: PermissionKey[]) {
  return { added: after.filter((key) => !before.includes(key)), removed: before.filter((key) => !after.includes(key)) }
}

export async function createRole(admin: AdminContext, input: { name: string; description: string; permissions: PermissionKey[] }): Promise<string> {
  assertCanGrantPermissions(admin, input.permissions)
  const key = slugify(input.name).replace(/-/g, "_").slice(0, 60) || "role"
  try {
    return await getDb().transaction(async (tx) => {
      const [role] = await tx.insert(adminRoles).values({ key, name: input.name, description: input.description }).returning({ id: adminRoles.id })
      if (input.permissions.length) await tx.insert(adminRolePermissions).values(input.permissions.map((permissionKey) => ({ roleId: role.id, permissionKey })))
      await recordAudit(tx, {
        actor: admin.actor,
        action: "role.created",
        entityType: "role",
        entityId: role.id,
        summary: `Created role "${input.name}" with ${input.permissions.length} permission(s)`,
        metadata: { permissions: input.permissions },
      })
      return role.id
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new ActionError("conflict", "A role with a similar name already exists.", { name: ["Choose a different name."] })
    throw error
  }
}

/**
 * Updates a role's details and permission set. The Super Admin role is never
 * editable (it implicitly holds everything), and nobody may edit the role they
 * are assigned to — both rules block self-escalation.
 */
export async function updateRole(admin: AdminContext, input: { id: string; name: string; description: string; permissions: PermissionKey[] }): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [role] = await tx.select().from(adminRoles).where(eq(adminRoles.id, input.id)).for("update")
    if (!role) throw new ActionError("not_found", "This role no longer exists.")
    if (role.isSuperAdmin) throw new ActionError("forbidden", "The Super Admin role always has every permission and cannot be edited.")
    if (role.id === admin.role.id && !admin.isSuperAdmin) throw new ActionError("forbidden", "You cannot change the permissions of your own role.")
    const before = await loadPermissions(tx, role.id)
    const { added, removed } = diff(before, input.permissions)
    assertCanGrantPermissions(admin, [...added, ...removed])

    await tx
      .update(adminRoles)
      .set({ name: role.isSystem ? role.name : input.name, description: input.description, updatedAt: new Date() })
      .where(eq(adminRoles.id, role.id))
    if (removed.length || added.length) {
      await tx.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, role.id))
      if (input.permissions.length) await tx.insert(adminRolePermissions).values(input.permissions.map((permissionKey) => ({ roleId: role.id, permissionKey })))
      await recordAudit(tx, {
        actor: admin.actor,
        action: "role.permissions_changed",
        entityType: "role",
        entityId: role.id,
        summary: `Changed permissions of "${role.name}": +${added.length} / −${removed.length}`,
        metadata: { added, removed },
      })
    }
    if (role.description !== input.description || (!role.isSystem && role.name !== input.name)) {
      await recordAudit(tx, { actor: admin.actor, action: "role.updated", entityType: "role", entityId: role.id, summary: `Updated details of role "${role.name}"` })
    }
  })
}

export async function deleteRole(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [role] = await tx.select().from(adminRoles).where(eq(adminRoles.id, id)).for("update")
    if (!role) throw new ActionError("not_found", "This role no longer exists.")
    if (role.isSystem) throw new ActionError("forbidden", "System roles cannot be deleted.")
    const [{ value }] = await tx.select({ value: count() }).from(adminUsers).where(eq(adminUsers.roleId, id))
    if (value > 0) throw new ActionError("conflict", `${value} administrator(s) still have this role. Assign them another role first.`)
    await tx.delete(adminRoles).where(eq(adminRoles.id, id))
    await recordAudit(tx, { actor: admin.actor, action: "role.deleted", entityType: "role", entityId: id, summary: `Deleted role "${role.name}"` })
  })
}

/** Roles with an `assignable` flag mirroring the server-side escalation rules (UI hint only). */
export async function roleOptionsFor(actor: { isSuperAdmin: boolean; permissions: PermissionKey[] }) {
  const roles = await listRoles()
  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    assignable: actor.isSuperAdmin || (!role.isSuperAdmin && role.permissions.every((key) => !isSensitivePermission(key) && actor.permissions.includes(key))),
  }))
}
