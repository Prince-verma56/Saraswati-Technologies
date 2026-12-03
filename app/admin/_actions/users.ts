"use server"

import { z } from "zod"
import { inviteUserSchema, roleInputSchema, updateUserSchema, userIdSchema } from "@/lib/admin/validation/users"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import { ActionError } from "@/lib/server/errors"
import { createRole, deleteRole, updateRole } from "@/lib/server/services/role-service"
import { inviteUser, issuePasswordResetLink, resendInvitation, revokeUserSessions, setUserSuspended, updateUser } from "@/lib/server/services/user-service"

export async function inviteUserAction(input: unknown) {
  return adminAction<typeof inviteUserSchema, { inviteUrl: string; emailed: boolean; userId: string }>({ permission: "users.create", schema: inviteUserSchema, input }, async ({ admin, data }) => {
    const result = await inviteUser(admin, data)
    return { ok: true, message: result.emailed ? "Invitation e-mailed." : "Administrator created. Share the invitation link securely.", data: result }
  })
}

export async function updateUserAction(input: unknown) {
  return adminAction({ permission: "users.edit", schema: updateUserSchema, input }, async ({ admin, data }) => {
    await updateUser(admin, data)
    return { ok: true, message: "Administrator updated." }
  })
}

export async function setUserSuspendedAction(input: unknown) {
  return adminAction({ permission: "users.manage", schema: z.object({ id: z.uuid(), suspended: z.boolean() }), input }, async ({ admin, data }) => {
    await setUserSuspended(admin, data.id, data.suspended)
    return { ok: true, message: data.suspended ? "Account suspended and signed out everywhere." : "Account reactivated." }
  })
}

/** Administrators may always revoke their own other sessions; others need users.manage. */
export async function revokeUserSessionsAction(input: unknown) {
  return adminAction<typeof userIdSchema, { revoked: number }>({ schema: userIdSchema, input }, async ({ admin, data }) => {
    if (data.id !== admin.user.id) assertCan(admin, "users.manage")
    const revoked = await revokeUserSessions(admin, data.id)
    return { ok: true, message: `${revoked} session${revoked === 1 ? "" : "s"} revoked.`, data: { revoked } }
  })
}

export async function issueResetLinkAction(input: unknown) {
  return adminAction<typeof userIdSchema, { url: string; emailed: boolean }>({ permission: "users.manage", schema: userIdSchema, input }, async ({ admin, data }) => {
    if (data.id === admin.user.id) throw new ActionError("invalid", "Change your own password from Profile & security.")
    const result = await issuePasswordResetLink(admin, data.id)
    return { ok: true, message: result.emailed ? "Reset link e-mailed." : "Reset link created. Share it securely.", data: { url: result.resetUrl, emailed: result.emailed } }
  })
}

export async function resendInvitationAction(input: unknown) {
  return adminAction<typeof userIdSchema, { url: string }>({ permission: "users.manage", schema: userIdSchema, input }, async ({ admin, data }) => {
    const result = await resendInvitation(admin, data.id)
    return { ok: true, message: "New invitation link created. The previous link no longer works.", data: { url: result.inviteUrl } }
  })
}

// ── Roles ────────────────────────────────────────────────────────────────────

export async function createRoleAction(input: unknown) {
  return adminAction<typeof roleInputSchema, { id: string }>({ permission: "roles.create", schema: roleInputSchema, input }, async ({ admin, data }) => {
    const id = await createRole(admin, data)
    return { ok: true, message: "Role created.", data: { id } }
  })
}

export async function updateRoleAction(input: unknown) {
  const schema = roleInputSchema.extend({ id: z.uuid() })
  return adminAction({ permission: "roles.edit", schema, input }, async ({ admin, data }) => {
    await updateRole(admin, data)
    return { ok: true, message: "Role saved. Changes apply to its administrators immediately." }
  })
}

export async function deleteRoleAction(input: unknown) {
  return adminAction({ permission: "roles.delete", schema: z.object({ id: z.uuid() }), input }, async ({ admin, data }) => {
    await deleteRole(admin, data.id)
    return { ok: true, message: "Role deleted." }
  })
}
