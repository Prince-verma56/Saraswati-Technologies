import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq, sql } from "drizzle-orm"
import { hashPassword, hashToken, passwordNeedsRehash, passwordPolicyError, verifyPassword } from "@/lib/server/auth/crypto"
import { safeAdminPath } from "@/lib/server/auth/guards"
import { createSession, deleteUserSessions, resolveSession } from "@/lib/server/auth/session"
import { getDb } from "@/lib/server/db/client"
import { adminSessions, adminTokens, adminUsers, auditLogs } from "@/lib/server/db/schema"
import {
  authenticate,
  completeInitialSetup,
  consumeTokenAndSetPassword,
  inspectToken,
  isSetupRequired,
  issueToken,
  LOGIN_RULES,
} from "@/lib/server/services/auth-service"
import { createAdmin, noRequest, rejectsWith, setUserStatus, TEST_PASSWORD } from "./helpers"

describe("password hashing", () => {
  it("hashes with scrypt, verifies, and rejects wrong passwords", async () => {
    const hash = await hashPassword("a sufficiently long passphrase")
    assert.match(hash, /^scrypt\$\d+\$8\$1\$/)
    assert.equal(await verifyPassword("a sufficiently long passphrase", hash), true)
    assert.equal(await verifyPassword("a sufficiently long passphrasE", hash), false)
    assert.equal(await verifyPassword("anything", null), false, "missing hash still verifies to false")
    assert.equal(passwordNeedsRehash(hash), false)
    assert.equal(passwordNeedsRehash("scrypt$1024$8$1$aa$bb"), true, "weaker parameters are upgraded on login")
  })

  it("enforces the password policy", () => {
    assert.ok(passwordPolicyError("short"))
    assert.ok(passwordPolicyError("password1234"))
    assert.ok(passwordPolicyError("aaaaaaaaaaaaaaa"))
    assert.ok(passwordPolicyError("priya.sharma-2026!", { email: "priya.sharma@example.com" }))
    assert.equal(passwordPolicyError("correct horse battery staple"), null)
  })

  it("only accepts relative admin paths as post-login redirects", () => {
    assert.equal(safeAdminPath("/admin/services"), "/admin/services")
    assert.equal(safeAdminPath("https://evil.example/admin"), "/admin")
    assert.equal(safeAdminPath("//evil.example"), "/admin")
    assert.equal(safeAdminPath("/admin/login"), "/admin")
    assert.equal(safeAdminPath(null), "/admin")
  })
})

describe("one-time setup", () => {
  it("requires the setup token, creates exactly one Super Admin, then locks", async () => {
    assert.equal(await isSetupRequired(), true)
    const input = { setupToken: "wrong-token", name: "First Admin", email: "first@example.test", password: "correct horse battery staple", confirmPassword: "correct horse battery staple" }
    await rejectsWith(completeInitialSetup(input, noRequest), "invalid", /setup token/)
    const created = await completeInitialSetup({ ...input, setupToken: process.env.ADMIN_SETUP_TOKEN! }, noRequest)
    assert.ok(created.token.length >= 40)
    assert.equal(await isSetupRequired(), false)
    await rejectsWith(completeInitialSetup({ ...input, email: "second@example.test", setupToken: process.env.ADMIN_SETUP_TOKEN! }, noRequest), "conflict")
    const identity = await resolveSession(created.token)
    assert.equal(identity?.isSuperAdmin, true)
  })
})

describe("login", () => {
  it("signs in with valid credentials and rotates any presented session", async () => {
    const admin = await createAdmin("editor")
    const first = await authenticate({ email: admin.user.email, password: TEST_PASSWORD, remember: false }, noRequest)
    assert.equal(first.ok, true)
    if (!first.ok) return
    const second = await authenticate({ email: admin.user.email, password: TEST_PASSWORD, remember: true }, noRequest, hashToken(first.token))
    assert.equal(second.ok, true)
    assert.equal(await resolveSession(first.token), null, "the previous session is destroyed on login")
    const [stored] = await getDb().select().from(adminSessions).where(eq(adminSessions.id, hashToken(second.ok ? second.token : "")))
    assert.equal(stored.persistent, true)
    assert.notEqual(stored.id, second.ok ? second.token : "", "only the digest is stored")
  })

  it("rejects wrong passwords, unknown accounts and suspended accounts with one generic outcome", async () => {
    const admin = await createAdmin("editor")
    const wrong = await authenticate({ email: admin.user.email, password: "not the password", remember: false }, { ip: "203.0.113.10", userAgent: null })
    const unknown = await authenticate({ email: "nobody@example.test", password: TEST_PASSWORD, remember: false }, { ip: "203.0.113.11", userAgent: null })
    await setUserStatus(admin.user.id, "suspended")
    const suspended = await authenticate({ email: admin.user.email, password: TEST_PASSWORD, remember: false }, { ip: "203.0.113.12", userAgent: null })
    for (const outcome of [wrong, unknown, suspended]) assert.deepEqual(outcome, { ok: false, reason: "invalid" })
    const failures = await getDb().select().from(auditLogs).where(eq(auditLogs.action, "auth.login_failed"))
    assert.ok(failures.length >= 3, "failed attempts are audited")
    assert.ok(failures.every((row) => !JSON.stringify(row).includes("not the password")), "passwords never reach the audit log")
  })

  it("rate-limits repeated failures for an account from one address", async () => {
    const admin = await createAdmin("editor")
    const request = { ip: "203.0.113.50", userAgent: null }
    let last
    for (let attempt = 0; attempt <= LOGIN_RULES.accountFromIp.limit; attempt++) {
      last = await authenticate({ email: admin.user.email, password: "wrong password!!", remember: false }, request)
    }
    assert.equal(last?.ok, false)
    assert.equal(last && !last.ok && last.reason, "rate_limited")
    const blocked = await authenticate({ email: admin.user.email, password: TEST_PASSWORD, remember: false }, request)
    assert.equal(blocked.ok, false, "even the right password is refused while blocked")
  })
})

describe("sessions", () => {
  it("expires on absolute and idle timeouts and on suspension", async () => {
    const admin = await createAdmin("editor")
    const db = getDb()
    const absolute = await createSession(db, admin.user.id, { persistent: false, request: noRequest })
    await db.update(adminSessions).set({ expiresAt: sql`now() - interval '1 minute'` }).where(eq(adminSessions.id, hashToken(absolute.token)))
    assert.equal(await resolveSession(absolute.token), null)

    const idle = await createSession(db, admin.user.id, { persistent: false, request: noRequest })
    await db.update(adminSessions).set({ lastSeenAt: sql`now() - interval '3 hours'` }).where(eq(adminSessions.id, hashToken(idle.token)))
    assert.equal(await resolveSession(idle.token), null, "standard sessions end after 2 hours idle")

    const live = await createSession(db, admin.user.id, { persistent: false, request: noRequest })
    assert.ok(await resolveSession(live.token))
    await setUserStatus(admin.user.id, "suspended")
    assert.equal(await resolveSession(live.token), null, "suspension ends sessions immediately")
  })

  it("revokes all sessions of a user", async () => {
    const admin = await createAdmin("editor")
    const extra = await createSession(getDb(), admin.user.id, { persistent: true, request: noRequest })
    const removed = await deleteUserSessions(getDb(), admin.user.id)
    assert.ok(removed >= 2)
    assert.equal(await resolveSession(extra.token), null)
  })
})

describe("invitation and password reset tokens", () => {
  it("are single-use and stored hashed", async () => {
    const admin = await createAdmin("editor")
    await getDb().update(adminUsers).set({ status: "active" }).where(eq(adminUsers.id, admin.user.id))
    const issued = await getDb().transaction((tx) => issueToken(tx, admin.user.id, "password_reset", null))
    const [row] = await getDb().select().from(adminTokens).where(eq(adminTokens.userId, admin.user.id))
    assert.notEqual(row.id, issued.token)
    assert.ok(await inspectToken(issued.token, "password_reset"))
    await consumeTokenAndSetPassword(issued.token, "password_reset", "another long passphrase here", noRequest)
    assert.equal(await resolveSession("x".repeat(43)), null)
    await rejectsWith(consumeTokenAndSetPassword(issued.token, "password_reset", "yet another long passphrase", noRequest), "invalid")
    const login = await authenticate({ email: admin.user.email, password: "another long passphrase here", remember: false }, { ip: "192.0.2.80", userAgent: null })
    assert.equal(login.ok, true)
  })
})
