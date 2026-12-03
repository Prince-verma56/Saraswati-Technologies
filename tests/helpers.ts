import { randomUUID } from "node:crypto"
import { eq } from "drizzle-orm"
import type { PermissionKey } from "@/lib/admin/permissions"
import { hashPassword } from "@/lib/server/auth/crypto"
import type { AdminContext } from "@/lib/server/auth/guards"
import { createSession, resolveSession } from "@/lib/server/auth/session"
import { getDb } from "@/lib/server/db/client"
import { adminRolePermissions, adminRoles, adminUsers } from "@/lib/server/db/schema"
import { ensureAccessControlCatalog } from "@/lib/server/services/access-catalog"

export const TEST_PASSWORD = "correct horse battery staple"
export const noRequest = { ip: "198.51.100.7", userAgent: "node-test" }

let catalog: Promise<{ superAdminRoleId: string; editorRoleId: string }> | null = null
export function roles() {
  catalog ??= ensureAccessControlCatalog(getDb())
  return catalog
}

/** Creates an active administrator and returns a real, session-backed context. */
export async function createAdmin(kind: "super" | "editor" | { permissions: PermissionKey[] }, options: { email?: string; name?: string } = {}): Promise<AdminContext & { password: string }> {
  const db = getDb()
  const { superAdminRoleId, editorRoleId } = await roles()
  let roleId = kind === "super" ? superAdminRoleId : editorRoleId
  if (typeof kind === "object") {
    const [role] = await db.insert(adminRoles).values({ key: `custom_${randomUUID().slice(0, 8)}`, name: `Custom ${randomUUID().slice(0, 6)}` }).returning({ id: adminRoles.id })
    if (kind.permissions.length) await db.insert(adminRolePermissions).values(kind.permissions.map((permissionKey) => ({ roleId: role.id, permissionKey })))
    roleId = role.id
  }
  const email = options.email ?? `admin-${randomUUID().slice(0, 8)}@example.test`
  const [user] = await db
    .insert(adminUsers)
    .values({ email, name: options.name ?? "Test Admin", roleId, status: "active", passwordHash: await hashPassword(TEST_PASSWORD), passwordChangedAt: new Date() })
    .returning({ id: adminUsers.id })
  const session = await createSession(db, user.id, { persistent: false, request: noRequest })
  const identity = await resolveSession(session.token)
  if (!identity) throw new Error("Could not resolve the test session")
  return { ...identity, actor: { id: identity.user.id, email: identity.user.email }, password: TEST_PASSWORD }
}

export async function setUserStatus(userId: string, status: "active" | "suspended" | "invited") {
  await getDb().update(adminUsers).set({ status }).where(eq(adminUsers.id, userId))
}

/** Asserts that a promise rejects with an ActionError of the given code. */
export async function rejectsWith(promise: Promise<unknown>, code: string, pattern?: RegExp) {
  try {
    await promise
  } catch (error) {
    const actual = (error as { code?: string; message?: string }) ?? {}
    if (actual.code !== code) throw new Error(`Expected ActionError "${code}", got ${actual.code ?? "unknown"}: ${actual.message}`)
    if (pattern && !pattern.test(actual.message ?? "")) throw new Error(`Message "${actual.message}" does not match ${pattern}`)
    return
  }
  throw new Error(`Expected rejection with "${code}", but it resolved`)
}
