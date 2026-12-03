import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { and, eq, notInArray } from "drizzle-orm"
import { DEFAULT_EDITOR_PERMISSIONS, hasPermission } from "@/lib/admin/permissions"
import { can } from "@/lib/server/auth/guards"
import { assertCanAssignRole, assertCanGrantPermissions } from "@/lib/server/auth/policy"
import { getDb } from "@/lib/server/db/client"
import { adminSessions, adminUsers } from "@/lib/server/db/schema"
import { createRole, deleteRole, listRoles, updateRole } from "@/lib/server/services/role-service"
import { inviteUser, setUserSuspended, updateUser } from "@/lib/server/services/user-service"
import { createAdmin, rejectsWith, roles } from "./helpers"

describe("default roles", () => {
  it("Super Admin implicitly holds everything; Editor holds the default content set only", async () => {
    const superAdmin = await createAdmin("super")
    const editor = await createAdmin("editor")
    assert.equal(can(superAdmin, "users.manage"), true)
    assert.equal(can(superAdmin, "audit_logs.view"), true)
    for (const key of DEFAULT_EDITOR_PERMISSIONS) assert.equal(can(editor, key), true, key)
    for (const key of ["users.view", "users.manage", "roles.edit", "audit_logs.view", "system_settings.edit", "services.delete", "enquiries.export"] as const) {
      assert.equal(hasPermission(editor, key), false, `editor must not have ${key}`)
    }
  })
})

describe("privilege escalation", () => {
  it("non-super admins can only grant non-sensitive permissions they hold", () => {
    const actor = { isSuperAdmin: false, permissions: ["services.view", "services.edit", "roles.edit"] as ("services.view" | "services.edit" | "roles.edit")[] }
    assertCanGrantPermissions(actor, ["services.view"])
    assert.throws(() => assertCanGrantPermissions(actor, ["services.delete"]))
    assert.throws(() => assertCanGrantPermissions(actor, ["roles.edit"]), "sensitive permissions need a Super Admin")
    assert.throws(() => assertCanAssignRole(actor, { isSuperAdmin: true, permissions: [] }))
  })

  it("an administrator with role management cannot change their own role", async () => {
    const manager = await createAdmin({ permissions: ["roles.view", "roles.edit", "services.view"] })
    const own = (await listRoles()).find((role) => role.id === manager.role.id)!
    await rejectsWith(updateRole(manager, { id: own.id, name: own.name, description: "", permissions: [...own.permissions, "users.manage"] }), "forbidden")
  })

  it("the Super Admin role is immutable and an Editor cannot invite administrators", async () => {
    const superAdmin = await createAdmin("super")
    const { superAdminRoleId } = await roles()
    await rejectsWith(updateRole(superAdmin, { id: superAdminRoleId, name: "x", description: "", permissions: [] }), "forbidden")
    const editor = await createAdmin("editor")
    assert.equal(can(editor, "users.create"), false)
    await rejectsWith(inviteUser(editor, { name: "Someone", email: "someone@example.test", roleId: superAdminRoleId }), "forbidden")
  })

  it("custom roles carry exactly their grants and cannot be deleted while assigned", async () => {
    const superAdmin = await createAdmin("super")
    const roleId = await createRole(superAdmin, { name: `Reviewer ${Date.now()}`, description: "Reads enquiries", permissions: ["enquiries.view"] })
    const reviewer = await createAdmin("editor")
    await updateUser(superAdmin, { id: reviewer.user.id, name: reviewer.user.name, roleId })
    const sessions = await getDb().select().from(adminSessions).where(eq(adminSessions.userId, reviewer.user.id))
    assert.equal(sessions.length, 0, "a role change signs the user out")
    const role = (await listRoles()).find((item) => item.id === roleId)!
    assert.deepEqual(role.permissions, ["enquiries.view"])
    await rejectsWith(deleteRole(superAdmin, roleId), "conflict")
  })
})

describe("last Super Admin protection", () => {
  it("refuses to remove the final active Super Admin, even for a stale (racing) actor", async () => {
    const db = getDb()
    const { superAdminRoleId, editorRoleId } = await roles()
    const a = await createAdmin("super")
    const b = await createAdmin("super")
    await db
      .update(adminUsers)
      .set({ status: "suspended" })
      .where(and(eq(adminUsers.roleId, superAdminRoleId), notInArray(adminUsers.id, [a.user.id, b.user.id])))

    await setUserSuspended(b, a.user.id, true) // b remains the only active Super Admin
    // `a` still holds a context loaded before the suspension, as in a race.
    await rejectsWith(setUserSuspended(a, b.user.id, true), "conflict", /last active Super Admin/)
    await rejectsWith(updateUser(a, { id: b.user.id, name: b.user.name, roleId: editorRoleId }), "conflict", /last active Super Admin/)
    await rejectsWith(updateUser(b, { id: b.user.id, name: b.user.name, roleId: editorRoleId }), "forbidden", /own role/)
    await rejectsWith(setUserSuspended(b, b.user.id, true), "forbidden")
  })

  it("only a Super Admin can manage another Super Admin", async () => {
    const manager = await createAdmin({ permissions: ["users.view", "users.edit", "users.manage"] })
    const target = await createAdmin("super")
    await rejectsWith(setUserSuspended(manager, target.user.id, true), "forbidden")
  })
})
