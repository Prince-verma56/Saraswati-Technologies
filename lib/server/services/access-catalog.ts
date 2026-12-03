import "server-only"
import { eq, inArray, notInArray } from "drizzle-orm"
import {
  ALL_PERMISSIONS,
  DEFAULT_EDITOR_PERMISSIONS,
  EDITOR_ROLE_KEY,
  SUPER_ADMIN_ROLE_KEY,
} from "@/lib/admin/permissions"
import type { Executor } from "../db/client"
import { adminPermissions, adminRolePermissions, adminRoles } from "../db/schema"

/**
 * Idempotently syncs the permission catalogue and the two system roles.
 * Runs from the seed, the CLI bootstrap and the web setup. Existing Editor
 * grants are never overwritten: only a newly created Editor role receives
 * the default permission set.
 */
export async function ensureAccessControlCatalog(executor: Executor): Promise<{ superAdminRoleId: string; editorRoleId: string }> {
  for (const permission of ALL_PERMISSIONS) {
    await executor
      .insert(adminPermissions)
      .values({ key: permission.key, resource: permission.resource, action: permission.action, description: permission.description })
      .onConflictDoUpdate({
        target: adminPermissions.key,
        set: { resource: permission.resource, action: permission.action, description: permission.description },
      })
  }
  await executor.delete(adminPermissions).where(notInArray(adminPermissions.key, ALL_PERMISSIONS.map((p) => p.key)))

  await executor
    .insert(adminRoles)
    .values({
      key: SUPER_ADMIN_ROLE_KEY,
      name: "Super Admin",
      description: "Complete access to every module, administrators, roles and audit history.",
      isSystem: true,
      isSuperAdmin: true,
    })
    .onConflictDoNothing({ target: adminRoles.key })

  const insertedEditor = await executor
    .insert(adminRoles)
    .values({
      key: EDITOR_ROLE_KEY,
      name: "Editor",
      description: "Manages website content within the permissions granted by a Super Admin.",
      isSystem: true,
      isSuperAdmin: false,
    })
    .onConflictDoNothing({ target: adminRoles.key })
    .returning({ id: adminRoles.id })

  if (insertedEditor[0]) {
    await executor
      .insert(adminRolePermissions)
      .values(DEFAULT_EDITOR_PERMISSIONS.map((permissionKey) => ({ roleId: insertedEditor[0].id, permissionKey })))
      .onConflictDoNothing()
  }

  const roles = await executor
    .select({ id: adminRoles.id, key: adminRoles.key })
    .from(adminRoles)
    .where(inArray(adminRoles.key, [SUPER_ADMIN_ROLE_KEY, EDITOR_ROLE_KEY]))
  const superAdminRoleId = roles.find((role) => role.key === SUPER_ADMIN_ROLE_KEY)?.id
  const editorRoleId = roles.find((role) => role.key === EDITOR_ROLE_KEY)?.id
  if (!superAdminRoleId || !editorRoleId) throw new Error("System roles could not be created.")

  // The Super Admin role is implicit-all; it never carries explicit grants.
  await executor.delete(adminRolePermissions).where(eq(adminRolePermissions.roleId, superAdminRoleId))
  return { superAdminRoleId, editorRoleId }
}
