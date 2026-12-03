import "server-only"
import { and, count, eq, sql } from "drizzle-orm"
import { isSensitivePermission, type PermissionKey, type PermissionSnapshot } from "@/lib/admin/permissions"
import type { Transaction } from "../db/client"
import { adminRoles, adminUsers } from "../db/schema"
import { ActionError } from "../errors"

/**
 * Privilege-escalation rules. A non-Super-Admin may only grant or assign what
 * they already hold, never a security-sensitive permission, and never the
 * Super Admin role. Nobody may change their own role or suspend themselves.
 */
export function assertCanGrantPermissions(actor: PermissionSnapshot, keys: PermissionKey[]): void {
  if (actor.isSuperAdmin) return
  const forbidden = keys.filter((key) => isSensitivePermission(key) || !actor.permissions.includes(key))
  if (forbidden.length > 0) {
    throw new ActionError("forbidden", "You can only grant non-sensitive permissions that you hold yourself.")
  }
}

export function assertCanAssignRole(
  actor: PermissionSnapshot,
  role: { isSuperAdmin: boolean; permissions: PermissionKey[] }
): void {
  if (role.isSuperAdmin && !actor.isSuperAdmin) {
    throw new ActionError("forbidden", "Only a Super Admin can assign the Super Admin role.")
  }
  if (!role.isSuperAdmin) assertCanGrantPermissions(actor, role.permissions)
}

export function assertCanManageTarget(actor: PermissionSnapshot & { user: { id: string } }, target: { id: string; isSuperAdmin: boolean }): void {
  if (target.isSuperAdmin && !actor.isSuperAdmin) {
    throw new ActionError("forbidden", "Only a Super Admin can manage another Super Admin.")
  }
}

const SUPER_ADMIN_GUARD_LOCK = 742_019_001

/**
 * Must run inside the transaction that removes Super Admin access from
 * `userId` (suspension or role change). Serialises concurrent attempts with an
 * advisory lock, then refuses if no other active Super Admin would remain.
 */
export async function assertNotLastSuperAdmin(tx: Transaction, userId: string): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(${SUPER_ADMIN_GUARD_LOCK})`)
  const [target] = await tx
    .select({ status: adminUsers.status, isSuperAdmin: adminRoles.isSuperAdmin })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminRoles.id, adminUsers.roleId))
    .where(eq(adminUsers.id, userId))
  if (!target || !target.isSuperAdmin || target.status !== "active") return

  const [{ value }] = await tx
    .select({ value: count() })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminRoles.id, adminUsers.roleId))
    .where(and(eq(adminRoles.isSuperAdmin, true), eq(adminUsers.status, "active"), sql`${adminUsers.id} <> ${userId}`))
  if (value === 0) {
    throw new ActionError("conflict", "This is the last active Super Admin. Promote another administrator first.")
  }
}
