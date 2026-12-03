import "server-only"
import { timingSafeEqual } from "node:crypto"
import { and, count, eq, gt, isNull, sql } from "drizzle-orm"
import type { z } from "zod"
import type { loginSchema, setupSchema } from "@/lib/admin/validation/auth"
import { recordAudit } from "../audit"
import { getDb } from "../db/client"
import { adminRecoveryRequests, adminTokens, adminUsers } from "../db/schema"
import { getAppUrl, getEnv } from "../env"
import { ActionError } from "../errors"
import { isMailConfigured, sendMail } from "../mail"
import { clearRateLimit, hitRateLimit, peekRateLimit, pruneRateLimits } from "../rate-limit"
import type { RequestMeta } from "../request-context"
import {
  generateToken,
  hashPassword,
  hashToken,
  passwordNeedsRehash,
  passwordPolicyError,
  sha256,
  verifyPassword,
} from "../auth/crypto"
import { createSession, deleteSessionById, deleteUserSessions, pruneExpiredSessions } from "../auth/session"
import { ensureAccessControlCatalog } from "./access-catalog"

export const LOGIN_RULES = {
  // Every attempt from one address.
  ip: { limit: 30, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  // Failures for one account from one address.
  accountFromIp: { limit: 5, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  // Failures for one account from anywhere (distributed guessing).
  account: { limit: 50, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },
} as const

const INVITE_TTL_HOURS = 72
const RESET_TTL_MINUTES = 60

const loginKeys = (email: string, ip: string | null) => {
  const ipHash = sha256(ip ?? "unknown").slice(0, 32)
  const emailHash = sha256(email).slice(0, 32)
  return {
    ip: `login:ip:${ipHash}`,
    accountFromIp: `login:acct-ip:${emailHash}:${ipHash}`,
    account: `login:acct:${emailHash}`,
  }
}

export type LoginOutcome =
  | { ok: true; userId: string; token: string; expiresAt: Date; persistent: boolean }
  | { ok: false; reason: "invalid" | "rate_limited"; retryAfterSeconds?: number }

/**
 * Verifies credentials and opens a new session. A previously presented session
 * is deleted (session rotation), so a fixated token can never be upgraded.
 */
export async function authenticate(
  input: z.output<typeof loginSchema>,
  request: RequestMeta,
  previousSessionId?: string | null
): Promise<LoginOutcome> {
  const db = getDb()
  const keys = loginKeys(input.email, request.ip)

  const ipState = await hitRateLimit(keys.ip, LOGIN_RULES.ip)
  if (!ipState.allowed) {
    if (ipState.retryAfterSeconds === LOGIN_RULES.ip.blockSeconds) {
      await recordAudit(db, {
        actor: null,
        action: "auth.login_rate_limited",
        entityType: "admin_session",
        summary: "Sign-in attempts from one address were rate limited",
        request,
      })
    }
    return { ok: false, reason: "rate_limited", retryAfterSeconds: ipState.retryAfterSeconds }
  }
  for (const key of [keys.accountFromIp, keys.account]) {
    const state = await peekRateLimit(key)
    if (!state.allowed) return { ok: false, reason: "rate_limited", retryAfterSeconds: state.retryAfterSeconds }
  }

  const [user] = await db
    .select({ id: adminUsers.id, email: adminUsers.email, status: adminUsers.status, passwordHash: adminUsers.passwordHash })
    .from(adminUsers)
    .where(eq(adminUsers.email, input.email))
    .limit(1)

  // verifyPassword spends equal time when the account or hash is missing.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? null)

  if (!valid || !user || user.status !== "active") {
    const accountFromIp = await hitRateLimit(keys.accountFromIp, LOGIN_RULES.accountFromIp)
    await hitRateLimit(keys.account, LOGIN_RULES.account)
    await recordAudit(db, {
      actor: null,
      action: "auth.login_failed",
      entityType: "admin_user",
      entityId: user?.id ?? null,
      summary: `Failed sign-in for ${input.email.slice(0, 120)}`,
      metadata: { reason: !user ? "unknown_account" : !valid ? "wrong_password" : `account_${user.status}` },
      request,
    })
    if (!accountFromIp.allowed) return { ok: false, reason: "rate_limited", retryAfterSeconds: accountFromIp.retryAfterSeconds }
    return { ok: false, reason: "invalid" }
  }

  const rehash = user.passwordHash && passwordNeedsRehash(user.passwordHash) ? await hashPassword(input.password) : null

  const session = await db.transaction(async (tx) => {
    if (previousSessionId) await deleteSessionById(tx, previousSessionId)
    const created = await createSession(tx, user.id, { persistent: input.remember, request })
    await tx
      .update(adminUsers)
      .set({ lastLoginAt: new Date(), ...(rehash ? { passwordHash: rehash } : {}) })
      .where(eq(adminUsers.id, user.id))
    await recordAudit(tx, {
      actor: { id: user.id, email: user.email },
      action: "auth.login",
      entityType: "admin_session",
      entityId: user.id,
      summary: input.remember ? "Signed in (remembered session)" : "Signed in",
      request,
    })
    return created
  })

  await clearRateLimit(keys.accountFromIp)
  if (Math.random() < 0.05) {
    await Promise.allSettled([pruneRateLimits(), pruneExpiredSessions(db)])
  }
  return { ok: true, userId: user.id, token: session.token, expiresAt: session.expiresAt, persistent: input.remember }
}

export async function recordLogout(sessionId: string, actor: { id: string; email: string }, request: RequestMeta) {
  const db = getDb()
  await db.transaction(async (tx) => {
    await deleteSessionById(tx, sessionId)
    await recordAudit(tx, { actor, action: "auth.logout", entityType: "admin_session", entityId: actor.id, summary: "Signed out", request })
  })
}

// ── One-time setup ───────────────────────────────────────────────────────────

const SETUP_LOCK = 742_019_002

export async function isSetupRequired(): Promise<boolean> {
  const [{ value }] = await getDb().select({ value: count() }).from(adminUsers)
  return value === 0
}

/** True when the web setup flow is enabled by configuration (token set). */
export function isWebSetupEnabled(): boolean {
  return Boolean(getEnv().ADMIN_SETUP_TOKEN)
}

function tokensMatch(provided: string, expected: string): boolean {
  // Compare fixed-length digests so the comparison leaks neither content nor length.
  const a = Buffer.from(sha256(provided), "hex")
  const b = Buffer.from(sha256(expected), "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Creates the first Super Admin. Requires the ADMIN_SETUP_TOKEN secret and
 * succeeds only while no administrator exists — an advisory lock makes two
 * simultaneous submissions safe.
 */
export async function completeInitialSetup(
  input: z.output<typeof setupSchema>,
  request: RequestMeta
): Promise<{ userId: string; token: string; expiresAt: Date }> {
  const configured = getEnv().ADMIN_SETUP_TOKEN
  if (!configured) throw new ActionError("forbidden", "Web setup is disabled on this server.")

  const limit = await hitRateLimit(`setup:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`, {
    limit: 10,
    windowSeconds: 60 * 60,
    blockSeconds: 60 * 60,
  })
  if (!limit.allowed) throw new ActionError("rate_limited", "Too many setup attempts. Try again later.")
  if (!tokensMatch(input.setupToken, configured)) {
    throw new ActionError("invalid", "The setup token is not valid.", { setupToken: ["The setup token is not valid."] })
  }
  const policyError = passwordPolicyError(input.password, { email: input.email, name: input.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })

  const passwordHash = await hashPassword(input.password)
  const db = getDb()
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${SETUP_LOCK})`)
    const [{ value }] = await tx.select({ value: count() }).from(adminUsers)
    if (value > 0) throw new ActionError("conflict", "Setup has already been completed. Sign in instead.")

    const { superAdminRoleId } = await ensureAccessControlCatalog(tx)
    const [user] = await tx
      .insert(adminUsers)
      .values({
        email: input.email,
        name: input.name,
        passwordHash,
        roleId: superAdminRoleId,
        status: "active",
        passwordChangedAt: new Date(),
        lastLoginAt: new Date(),
      })
      .returning({ id: adminUsers.id })
    await recordAudit(tx, {
      actor: { id: user.id, email: input.email },
      action: "admin.setup_completed",
      entityType: "admin_user",
      entityId: user.id,
      summary: "Initial Super Admin created through web setup",
      request,
    })
    const session = await createSession(tx, user.id, { persistent: false, request })
    return { userId: user.id, ...session }
  })
}

// ── Invitation and password-reset tokens ─────────────────────────────────────

export async function issueToken(
  executor: Parameters<typeof createSession>[0],
  userId: string,
  purpose: "invite" | "password_reset",
  createdById: string | null
): Promise<{ token: string; url: string; expiresAt: Date }> {
  const token = generateToken()
  const ttlMs = purpose === "invite" ? INVITE_TTL_HOURS * 3_600_000 : RESET_TTL_MINUTES * 60_000
  const expiresAt = new Date(Date.now() + ttlMs)
  // Any earlier unused token of the same purpose is invalidated.
  await executor.delete(adminTokens).where(and(eq(adminTokens.userId, userId), eq(adminTokens.purpose, purpose)))
  await executor.insert(adminTokens).values({ id: hashToken(token), userId, purpose, expiresAt, createdById })
  const path = purpose === "invite" ? "/admin/invite/" : "/admin/reset-password/"
  return { token, url: `${getAppUrl()}${path}${token}`, expiresAt }
}

export interface TokenSubject {
  userId: string
  email: string
  name: string
}

/** Looks up a still-valid token without consuming it (used to render the form). */
export async function inspectToken(token: string, purpose: "invite" | "password_reset"): Promise<TokenSubject | null> {
  if (token.length < 32 || token.length > 128) return null
  const [row] = await getDb()
    .select({ userId: adminUsers.id, email: adminUsers.email, name: adminUsers.name, status: adminUsers.status })
    .from(adminTokens)
    .innerJoin(adminUsers, eq(adminUsers.id, adminTokens.userId))
    .where(
      and(
        eq(adminTokens.id, hashToken(token)),
        eq(adminTokens.purpose, purpose),
        isNull(adminTokens.usedAt),
        gt(adminTokens.expiresAt, sql`now()`)
      )
    )
    .limit(1)
  if (!row) return null
  if (purpose === "invite" && row.status !== "invited") return null
  if (purpose === "password_reset" && row.status !== "active") return null
  return { userId: row.userId, email: row.email, name: row.name }
}

/**
 * Consumes an invitation or reset token and sets the password. Invitations
 * activate the account; resets revoke every existing session of the user.
 */
export async function consumeTokenAndSetPassword(
  token: string,
  purpose: "invite" | "password_reset",
  password: string,
  request: RequestMeta
): Promise<{ userId: string; email: string }> {
  const subject = await inspectToken(token, purpose)
  if (!subject) throw new ActionError("invalid", "This link is invalid or has expired. Ask a Super Admin for a new one.")
  const policyError = passwordPolicyError(password, { email: subject.email, name: subject.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })
  const passwordHash = await hashPassword(password)

  await getDb().transaction(async (tx) => {
    const consumed = await tx
      .update(adminTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(adminTokens.id, hashToken(token)), isNull(adminTokens.usedAt)))
      .returning({ id: adminTokens.id })
    if (consumed.length === 0) throw new ActionError("invalid", "This link has already been used.")

    await tx
      .update(adminUsers)
      .set({ passwordHash, passwordChangedAt: new Date(), updatedAt: new Date(), ...(purpose === "invite" ? { status: "active" as const } : {}) })
      .where(eq(adminUsers.id, subject.userId))
    if (purpose === "password_reset") {
      await deleteUserSessions(tx, subject.userId)
      await tx
        .update(adminRecoveryRequests)
        .set({ resolvedAt: new Date() })
        .where(and(eq(adminRecoveryRequests.userId, subject.userId), isNull(adminRecoveryRequests.resolvedAt)))
    }
    await recordAudit(tx, {
      actor: { id: subject.userId, email: subject.email },
      action: purpose === "invite" ? "admin.invitation_accepted" : "auth.password_reset_completed",
      entityType: "admin_user",
      entityId: subject.userId,
      summary: purpose === "invite" ? "Invitation accepted and password set" : "Password reset completed; all sessions revoked",
      request,
    })
  })
  return { userId: subject.userId, email: subject.email }
}

/**
 * Forgot-password request. Always resolves the same way so the response never
 * reveals whether an account exists. With e-mail configured the user receives
 * a reset link; otherwise a recovery request is queued for a Super Admin.
 */
export async function requestPasswordReset(email: string, request: RequestMeta): Promise<void> {
  const db = getDb()
  const ipKey = `reset:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`
  const accountKey = `reset:acct:${sha256(email).slice(0, 32)}`
  const ipState = await hitRateLimit(ipKey, { limit: 10, windowSeconds: 3600, blockSeconds: 3600 })
  const accountState = await hitRateLimit(accountKey, { limit: 3, windowSeconds: 3600, blockSeconds: 3600 })
  if (!ipState.allowed || !accountState.allowed) return

  const [user] = await db
    .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, status: adminUsers.status })
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1)
  if (!user || user.status !== "active") return

  if (isMailConfigured()) {
    const issued = await db.transaction((tx) => issueToken(tx, user.id, "password_reset", null))
    const sent = await sendMail({
      to: user.email,
      subject: "Reset your Saraswati Technologies admin password",
      text: `Hello ${user.name},\n\nUse this link within ${RESET_TTL_MINUTES} minutes to choose a new password:\n${issued.url}\n\nIf you did not request this, you can ignore this message.`,
    })
    if (sent) {
      await recordAudit(db, {
        actor: null,
        action: "auth.password_reset_requested",
        entityType: "admin_user",
        entityId: user.id,
        summary: "Password reset link e-mailed",
        request,
      })
      return
    }
  }

  await db.transaction(async (tx) => {
    const [open] = await tx
      .select({ id: adminRecoveryRequests.id })
      .from(adminRecoveryRequests)
      .where(and(eq(adminRecoveryRequests.userId, user.id), isNull(adminRecoveryRequests.resolvedAt)))
      .limit(1)
    if (!open) await tx.insert(adminRecoveryRequests).values({ userId: user.id })
    await recordAudit(tx, {
      actor: null,
      action: "auth.password_reset_requested",
      entityType: "admin_user",
      entityId: user.id,
      summary: "Password recovery requested; awaiting a Super Admin",
      request,
    })
  })
}

export async function changeOwnPassword(
  actor: { id: string; email: string; name: string; sessionId: string },
  currentPassword: string,
  newPassword: string,
  request: RequestMeta
): Promise<void> {
  const db = getDb()
  const limit = await hitRateLimit(`password-change:${actor.id}`, { limit: 5, windowSeconds: 900, blockSeconds: 900 })
  if (!limit.allowed) throw new ActionError("rate_limited", "Too many attempts. Try again in a few minutes.")
  const [user] = await db.select({ passwordHash: adminUsers.passwordHash }).from(adminUsers).where(eq(adminUsers.id, actor.id))
  if (!(await verifyPassword(currentPassword, user?.passwordHash ?? null))) {
    throw new ActionError("invalid", "Your current password is incorrect.", { currentPassword: ["Your current password is incorrect."] })
  }
  const policyError = passwordPolicyError(newPassword, { email: actor.email, name: actor.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })
  const passwordHash = await hashPassword(newPassword)
  await db.transaction(async (tx) => {
    await tx.update(adminUsers).set({ passwordHash, passwordChangedAt: new Date(), updatedAt: new Date() }).where(eq(adminUsers.id, actor.id))
    const revoked = await deleteUserSessions(tx, actor.id, actor.sessionId)
    await recordAudit(tx, {
      actor,
      action: "auth.password_changed",
      entityType: "admin_user",
      entityId: actor.id,
      summary: `Password changed; ${revoked} other session(s) revoked`,
      request,
    })
  })
}
