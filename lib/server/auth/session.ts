import "server-only"
import { and, eq, lt, ne, or, sql } from "drizzle-orm"
import { cookies } from "next/headers"
import { getDb, type Executor } from "../db/client"
import { adminRolePermissions, adminRoles, adminSessions, adminUsers } from "../db/schema"
import { isProduction } from "../env"
import type { RequestMeta } from "../request-context"
import { generateToken, hashToken } from "./crypto"
import { isPermissionKey, type PermissionKey, type PermissionSnapshot } from "@/lib/admin/permissions"

/**
 * Server-managed sessions. The browser holds only a random 256-bit token in an
 * HttpOnly cookie; the database stores its SHA-256 digest, so a database leak
 * does not yield usable sessions. Every request re-reads the user, role and
 * permissions, so suspension and role changes take effect immediately.
 */
export const SESSION_POLICY = {
  standard: { absoluteSeconds: 12 * 60 * 60, idleSeconds: 2 * 60 * 60 },
  persistent: { absoluteSeconds: 30 * 24 * 60 * 60, idleSeconds: 7 * 24 * 60 * 60 },
  touchIntervalSeconds: 5 * 60,
} as const

/** `__Host-` binds the cookie to this exact origin over HTTPS (production only). */
export function sessionCookieName(): string {
  return isProduction() ? "__Host-st_admin_session" : "st_admin_session"
}

export interface AdminIdentity extends PermissionSnapshot {
  sessionId: string
  user: { id: string; email: string; name: string }
  role: { id: string; key: string; name: string }
}

export async function createSession(
  executor: Executor,
  userId: string,
  options: { persistent: boolean; request: RequestMeta }
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken()
  const policy = options.persistent ? SESSION_POLICY.persistent : SESSION_POLICY.standard
  const expiresAt = new Date(Date.now() + policy.absoluteSeconds * 1000)
  await executor.insert(adminSessions).values({
    id: hashToken(token),
    userId,
    persistent: options.persistent,
    expiresAt,
    ipAddress: options.request.ip,
    userAgent: options.request.userAgent,
  })
  return { token, expiresAt }
}

/** Only callable from Server Actions and Route Handlers. */
export async function setSessionCookie(token: string, expiresAt: Date, persistent: boolean): Promise<void> {
  const store = await cookies()
  store.set(sessionCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    // A standard session is a browser-session cookie; "remember me" persists it.
    ...(persistent ? { expires: expiresAt } : {}),
    priority: "high",
  })
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies()
  store.set(sessionCookieName(), "", {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
}

export async function readSessionToken(): Promise<string | null> {
  const value = (await cookies()).get(sessionCookieName())?.value
  return value && value.length >= 32 && value.length <= 128 ? value : null
}

export async function loadPermissions(executor: Executor, roleId: string): Promise<PermissionKey[]> {
  const rows = await executor
    .select({ key: adminRolePermissions.permissionKey })
    .from(adminRolePermissions)
    .where(eq(adminRolePermissions.roleId, roleId))
  return rows.map((row) => row.key).filter(isPermissionKey)
}

/**
 * Resolves a raw session token to the signed-in administrator, enforcing the
 * absolute and idle expiry and the account status. Expired sessions are deleted.
 */
export async function resolveSession(token: string): Promise<AdminIdentity | null> {
  const db = getDb()
  const id = hashToken(token)
  const [row] = await db
    .select({
      session: adminSessions,
      user: { id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, status: adminUsers.status },
      role: { id: adminRoles.id, key: adminRoles.key, name: adminRoles.name, isSuperAdmin: adminRoles.isSuperAdmin },
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .innerJoin(adminRoles, eq(adminRoles.id, adminUsers.roleId))
    .where(eq(adminSessions.id, id))
    .limit(1)

  if (!row) return null

  const now = Date.now()
  const policy = row.session.persistent ? SESSION_POLICY.persistent : SESSION_POLICY.standard
  const idleExpired = now - row.session.lastSeenAt.getTime() > policy.idleSeconds * 1000
  if (row.session.expiresAt.getTime() <= now || idleExpired || row.user.status !== "active") {
    await db.delete(adminSessions).where(eq(adminSessions.id, id))
    return null
  }

  if (now - row.session.lastSeenAt.getTime() > SESSION_POLICY.touchIntervalSeconds * 1000) {
    await db.update(adminSessions).set({ lastSeenAt: new Date(now) }).where(eq(adminSessions.id, id))
  }

  const permissions = row.role.isSuperAdmin ? [] : await loadPermissions(db, row.role.id)
  return {
    sessionId: id,
    user: { id: row.user.id, email: row.user.email, name: row.user.name },
    role: { id: row.role.id, key: row.role.key, name: row.role.name },
    isSuperAdmin: row.role.isSuperAdmin,
    permissions,
  }
}

export async function deleteSessionById(executor: Executor, sessionId: string): Promise<void> {
  await executor.delete(adminSessions).where(eq(adminSessions.id, sessionId))
}

/** Revokes every session of a user, optionally keeping the caller's current one. */
export async function deleteUserSessions(executor: Executor, userId: string, keepSessionId?: string): Promise<number> {
  const condition = keepSessionId
    ? and(eq(adminSessions.userId, userId), ne(adminSessions.id, keepSessionId))
    : eq(adminSessions.userId, userId)
  const deleted = await executor.delete(adminSessions).where(condition).returning({ id: adminSessions.id })
  return deleted.length
}

export async function pruneExpiredSessions(executor: Executor): Promise<void> {
  await executor
    .delete(adminSessions)
    .where(
      or(
        lt(adminSessions.expiresAt, sql`now()`),
        and(eq(adminSessions.persistent, false), lt(adminSessions.lastSeenAt, sql`now() - interval '1 day'`))
      )
    )
}
