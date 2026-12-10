import "server-only"
import { and, asc, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm"
import type { PermissionKey } from "@/lib/admin/permissions"
import { recordAudit } from "../audit"
import { getDb, type Executor } from "../db/client"
import { adminRecoveryRequests, adminRoles, adminSessions, adminUsers } from "../db/schema"
import { ActionError, isUniqueViolation } from "../errors"
import { isMailConfigured } from "../mail"
import { sendTemplate } from "../email/service"
import type { AdminContext } from "../auth/guards"
import { assertCanAssignRole, assertCanManageTarget, assertNotLastSuperAdmin } from "../auth/policy"
import { deleteUserSessions, loadPermissions } from "../auth/session"
import { likeTerm } from "./editorial-shared"
import { issueToken } from "./auth-service"

async function loadRole(executor: Executor, roleId: string): Promise<{ id: string; name: string; isSuperAdmin: boolean; permissions: PermissionKey[] }> {
  const [role] = await executor.select().from(adminRoles).where(eq(adminRoles.id, roleId))
  if (!role) throw new ActionError("invalid", "That role no longer exists.", { roleId: ["Choose a role."] })
  return { id: role.id, name: role.name, isSuperAdmin: role.isSuperAdmin, permissions: role.isSuperAdmin ? [] : await loadPermissions(executor, role.id) }
}

async function loadTarget(executor: Executor, userId: string, lock = false) {
  const query = executor
    .select({ user: adminUsers, roleName: adminRoles.name, isSuperAdmin: adminRoles.isSuperAdmin })
    .from(adminUsers)
    .innerJoin(adminRoles, eq(adminRoles.id, adminUsers.roleId))
    .where(eq(adminUsers.id, userId))
  const [row] = lock ? await query.for("update", { of: adminUsers }) : await query
  if (!row) throw new ActionError("not_found", "This administrator no longer exists.")
  return row
}

export async function listUsers(params: { q?: string; status?: string; page: number; pageSize: number }) {
  const db = getDb()
  const conditions = [
    params.q ? or(ilike(adminUsers.name, likeTerm(params.q)), ilike(adminUsers.email, likeTerm(params.q))) : undefined,
    params.status === "active" || params.status === "invited" || params.status === "suspended" ? eq(adminUsers.status, params.status) : undefined,
  ].filter(Boolean)
  const where = conditions.length ? and(...conditions) : undefined
  const sessions = db
    .select({ userId: adminSessions.userId, sessionCount: count().as("session_count") })
    .from(adminSessions)
    .where(sql`${adminSessions.expiresAt} > now()`)
    .groupBy(adminSessions.userId)
    .as("sessions")
  const recovery = db
    .select({ userId: adminRecoveryRequests.userId, pending: count().as("pending") })
    .from(adminRecoveryRequests)
    .where(isNull(adminRecoveryRequests.resolvedAt))
    .groupBy(adminRecoveryRequests.userId)
    .as("recovery")
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: adminUsers.id,
        name: adminUsers.name,
        email: adminUsers.email,
        status: adminUsers.status,
        createdAt: adminUsers.createdAt,
        lastLoginAt: adminUsers.lastLoginAt,
        roleId: adminRoles.id,
        roleName: adminRoles.name,
        isSuperAdmin: adminRoles.isSuperAdmin,
        sessionCount: sessions.sessionCount,
        pendingRecovery: recovery.pending,
      })
      .from(adminUsers)
      .innerJoin(adminRoles, eq(adminRoles.id, adminUsers.roleId))
      .leftJoin(sessions, eq(sessions.userId, adminUsers.id))
      .leftJoin(recovery, eq(recovery.userId, adminUsers.id))
      .where(where)
      .orderBy(asc(adminUsers.name))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(adminUsers).where(where),
  ])
  return {
    total,
    items: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      sessionCount: Number(row.sessionCount ?? 0),
      pendingRecovery: Number(row.pendingRecovery ?? 0) > 0,
    })),
  }
}

export async function getUserDetail(id: string) {
  const db = getDb()
  const row = await loadTarget(db, id).catch(() => null)
  if (!row) return null
  const sessions = await db
    .select({ createdAt: adminSessions.createdAt, lastSeenAt: adminSessions.lastSeenAt, expiresAt: adminSessions.expiresAt, persistent: adminSessions.persistent, ipAddress: adminSessions.ipAddress, userAgent: adminSessions.userAgent })
    .from(adminSessions)
    .where(and(eq(adminSessions.userId, id), sql`${adminSessions.expiresAt} > now()`))
    .orderBy(desc(adminSessions.lastSeenAt))
  const [pending] = await db
    .select({ requestedAt: adminRecoveryRequests.requestedAt })
    .from(adminRecoveryRequests)
    .where(and(eq(adminRecoveryRequests.userId, id), isNull(adminRecoveryRequests.resolvedAt)))
    .limit(1)
  return {
    user: {
      id: row.user.id,
      name: row.user.name,
      email: row.user.email,
      status: row.user.status,
      roleId: row.user.roleId,
      roleName: row.roleName,
      isSuperAdmin: row.isSuperAdmin,
      createdAt: row.user.createdAt.toISOString(),
      lastLoginAt: row.user.lastLoginAt?.toISOString() ?? null,
      passwordChangedAt: row.user.passwordChangedAt?.toISOString() ?? null,
    },
    sessions: sessions.map((session) => ({
      ...session,
      createdAt: session.createdAt.toISOString(),
      lastSeenAt: session.lastSeenAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    })),
    recoveryRequestedAt: pending?.requestedAt.toISOString() ?? null,
  }
}

/**
 * Creates an invited administrator. There is no public sign-up: the new user
 * sets their own password through a single-use, 72-hour invitation link,
 * e-mailed when a provider is configured and otherwise shown once to the inviter.
 */
export async function inviteUser(admin: AdminContext, input: { name: string; email: string; roleId: string }): Promise<{ inviteUrl: string; emailed: boolean; userId: string }> {
  const db = getDb()
  const role = await loadRole(db, input.roleId)
  assertCanAssignRole(admin, role)
  try {
    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(adminUsers)
        .values({ name: input.name, email: input.email, roleId: role.id, status: "invited", createdById: admin.user.id })
        .returning({ id: adminUsers.id })
      const invite = await issueToken(tx, user.id, "invite", admin.user.id)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "admin.user_invited",
        entityType: "admin_user",
        entityId: user.id,
        summary: `Invited ${input.email} as ${role.name}`,
        metadata: { role: role.name },
      })
      return { userId: user.id, inviteUrl: invite.url }
    })
    // Through the template service, like every other message: the branded
    // layout, the demo redirect and the delivery log all come with it.
    const emailed = isMailConfigured()
      ? await sendTemplate({
          key: "admin_invite",
          to: input.email,
          data: { customer_name: input.name, action_url: result.inviteUrl },
          dedupeKey: `admin-invite:${result.userId}:${Date.now()}`,
        })
      : { ok: false }
    return { ...result, emailed: emailed.ok }
  } catch (error) {
    if (isUniqueViolation(error)) throw new ActionError("conflict", "An administrator with this e-mail already exists.", { email: ["This e-mail is already registered."] })
    throw error
  }
}

export async function resendInvitation(admin: AdminContext, userId: string): Promise<{ inviteUrl: string }> {
  return getDb().transaction(async (tx) => {
    const target = await loadTarget(tx, userId, true)
    assertCanManageTarget(admin, { id: userId, isSuperAdmin: target.isSuperAdmin })
    if (target.user.status !== "invited") throw new ActionError("invalid", "This administrator has already accepted their invitation.")
    const invite = await issueToken(tx, userId, "invite", admin.user.id)
    await recordAudit(tx, { actor: admin.actor, action: "admin.invitation_reissued", entityType: "admin_user", entityId: userId, summary: `Issued a new invitation link for ${target.user.email}` })
    return { inviteUrl: invite.url }
  })
}

export async function updateUser(admin: AdminContext, input: { id: string; name: string; roleId: string }): Promise<void> {
  await getDb().transaction(async (tx) => {
    const target = await loadTarget(tx, input.id, true)
    assertCanManageTarget(admin, { id: input.id, isSuperAdmin: target.isSuperAdmin })
    const roleChanged = target.user.roleId !== input.roleId
    if (roleChanged) {
      if (input.id === admin.user.id) throw new ActionError("forbidden", "You cannot change your own role. Ask another Super Admin.")
      const role = await loadRole(tx, input.roleId)
      assertCanAssignRole(admin, role)
      if (target.isSuperAdmin && !role.isSuperAdmin) await assertNotLastSuperAdmin(tx, input.id)
      await tx.update(adminUsers).set({ roleId: role.id, updatedAt: new Date() }).where(eq(adminUsers.id, input.id))
      // Privilege change: force the user to sign in again.
      const revoked = await deleteUserSessions(tx, input.id)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "admin.role_changed",
        entityType: "admin_user",
        entityId: input.id,
        summary: `Changed role of ${target.user.email}: ${target.roleName} → ${role.name}; ${revoked} session(s) revoked`,
        metadata: { from: target.roleName, to: role.name },
      })
    }
    if (target.user.name !== input.name) {
      await tx.update(adminUsers).set({ name: input.name, updatedAt: new Date() }).where(eq(adminUsers.id, input.id))
      await recordAudit(tx, { actor: admin.actor, action: "admin.updated", entityType: "admin_user", entityId: input.id, summary: `Updated the name of ${target.user.email}` })
    }
  })
}

export async function setUserSuspended(admin: AdminContext, userId: string, suspended: boolean): Promise<void> {
  await getDb().transaction(async (tx) => {
    const target = await loadTarget(tx, userId, true)
    assertCanManageTarget(admin, { id: userId, isSuperAdmin: target.isSuperAdmin })
    if (userId === admin.user.id) throw new ActionError("forbidden", "You cannot suspend or reactivate your own account.")
    if (suspended) {
      if (target.user.status === "suspended") return
      await assertNotLastSuperAdmin(tx, userId)
      await tx.update(adminUsers).set({ status: "suspended", updatedAt: new Date() }).where(eq(adminUsers.id, userId))
      const revoked = await deleteUserSessions(tx, userId)
      await recordAudit(tx, { actor: admin.actor, action: "admin.suspended", entityType: "admin_user", entityId: userId, summary: `Suspended ${target.user.email}; ${revoked} session(s) revoked` })
    } else {
      if (target.user.status !== "suspended") return
      const status = target.user.passwordHash ? "active" : "invited"
      await tx.update(adminUsers).set({ status, updatedAt: new Date() }).where(eq(adminUsers.id, userId))
      await recordAudit(tx, { actor: admin.actor, action: "admin.reactivated", entityType: "admin_user", entityId: userId, summary: `Reactivated ${target.user.email} (${status})` })
    }
  })
}

export async function revokeUserSessions(admin: AdminContext, userId: string): Promise<number> {
  return getDb().transaction(async (tx) => {
    const target = await loadTarget(tx, userId)
    assertCanManageTarget(admin, { id: userId, isSuperAdmin: target.isSuperAdmin })
    const keep = userId === admin.user.id ? admin.sessionId : undefined
    const revoked = await deleteUserSessions(tx, userId, keep)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "admin.sessions_revoked",
      entityType: "admin_user",
      entityId: userId,
      summary: `Revoked ${revoked} session(s) of ${target.user.email}${keep ? " (kept the current one)" : ""}`,
    })
    return revoked
  })
}

/** Administrator-assisted recovery: a single-use, 60-minute reset link shown once. */
export async function issuePasswordResetLink(admin: AdminContext, userId: string): Promise<{ resetUrl: string; emailed: boolean }> {
  const result = await getDb().transaction(async (tx) => {
    const target = await loadTarget(tx, userId, true)
    assertCanManageTarget(admin, { id: userId, isSuperAdmin: target.isSuperAdmin })
    if (target.user.status !== "active") throw new ActionError("invalid", "Only active administrators can reset a password. Re-send the invitation instead.")
    const reset = await issueToken(tx, userId, "password_reset", admin.user.id)
    await tx
      .update(adminRecoveryRequests)
      .set({ resolvedAt: new Date(), resolvedById: admin.user.id })
      .where(and(eq(adminRecoveryRequests.userId, userId), isNull(adminRecoveryRequests.resolvedAt)))
    await recordAudit(tx, { actor: admin.actor, action: "admin.password_reset_issued", entityType: "admin_user", entityId: userId, summary: `Issued a password reset link for ${target.user.email}` })
    return { resetUrl: reset.url, email: target.user.email, name: target.user.name }
  })
  const emailed = isMailConfigured()
    ? await sendTemplate({
        key: "admin_password_reset",
        to: result.email,
        data: { customer_name: result.name, action_url: result.resetUrl },
        dedupeKey: `admin-reset:${userId}:${Date.now()}`,
      })
    : { ok: false }
  return { resetUrl: result.resetUrl, emailed: emailed.ok }
}

export async function countAdministrators(): Promise<{ total: number; active: number }> {
  const rows = await getDb().select({ status: adminUsers.status, value: count() }).from(adminUsers).groupBy(adminUsers.status)
  return { total: rows.reduce((sum, row) => sum + row.value, 0), active: rows.find((row) => row.status === "active")?.value ?? 0 }
}

export async function pendingRecoveryRequests() {
  return getDb()
    .select({ userId: adminRecoveryRequests.userId, requestedAt: adminRecoveryRequests.requestedAt, name: adminUsers.name, email: adminUsers.email })
    .from(adminRecoveryRequests)
    .innerJoin(adminUsers, eq(adminUsers.id, adminRecoveryRequests.userId))
    .where(isNull(adminRecoveryRequests.resolvedAt))
    .orderBy(desc(adminRecoveryRequests.requestedAt))
    .limit(10)
}
