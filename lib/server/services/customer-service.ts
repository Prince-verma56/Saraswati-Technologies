import "server-only"
import { and, eq, isNull, sql } from "drizzle-orm"
import {
  changePasswordSchema,
  forgotPasswordSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  signInSchema,
  updateProfileSchema,
} from "@/lib/admin/validation/customer-auth"
import { getDb, type Executor } from "../db/client"
import { customers, customerTokens, orders } from "../db/schema"
import { ActionError } from "../errors"
import { hitRateLimit } from "../rate-limit"
import { RATE_LIMIT_POLICIES } from "../rate-limit-policies"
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
import { createCustomerSession, revokeAllCustomerSessions } from "../auth/customer-session"
import { notifyCustomerAccount } from "./customer-notifications"

/**
 * Customer accounts.
 *
 * ## Two rules shape almost every function here
 *
 * **1. Never reveal whether an address has an account.** Registration, sign-in
 * and password reset all answer the same way whether or not the address is
 * known. An endpoint that answers differently is an account-enumeration
 * oracle: it tells an attacker which addresses to spend their guesses on, and
 * tells anyone which of their colleagues bought from us.
 *
 * **2. The server decides what is proven.** Verification state, account
 * status and session lifetime are set from what the server can check. Nothing
 * the browser sends can assert them, which is why none of the schemas have a
 * field for them.
 *
 * Tokens are random 256-bit values; only their SHA-256 is stored, and marking
 * one used is part of the statement that reads it, so two clicks on the same
 * link cannot both succeed.
 */

const VERIFY_TTL_MINUTES = 24 * 60
const RESET_TTL_MINUTES = 30

export interface CustomerSummary {
  id: string
  email: string
  name: string
  phone: string
  company: string
  emailVerified: boolean
}

function toSummary(row: typeof customers.$inferSelect): CustomerSummary {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    company: row.company,
    emailVerified: row.emailVerifiedAt !== null,
  }
}

/** Issues a single-use link and invalidates any earlier one for that purpose. */
async function issueToken(
  executor: Executor,
  customerId: string,
  purpose: "verify_email" | "password_reset",
  ttlMinutes: number
): Promise<string> {
  // An older link for the same purpose is spent: a reset e-mail the customer
  // did not ask for must not leave a second working link behind.
  await executor
    .update(customerTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(customerTokens.customerId, customerId),
        eq(customerTokens.purpose, purpose),
        isNull(customerTokens.usedAt)
      )
    )

  const token = generateToken()
  await executor.insert(customerTokens).values({
    id: hashToken(token),
    customerId,
    purpose,
    expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
  })
  return token
}

/**
 * Consumes a link, or returns null.
 *
 * The `usedAt IS NULL` test lives in the UPDATE's own WHERE clause, so the
 * database decides the race: of two simultaneous clicks exactly one updates a
 * row, and the other gets nothing.
 */
async function consumeToken(
  token: string,
  purpose: "verify_email" | "password_reset"
): Promise<{ customerId: string } | null> {
  const [row] = await getDb()
    .update(customerTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(customerTokens.id, hashToken(token)),
        eq(customerTokens.purpose, purpose),
        isNull(customerTokens.usedAt),
        sql`${customerTokens.expiresAt} > now()`
      )
    )
    .returning({ customerId: customerTokens.customerId })
  return row ?? null
}

/* ── Registration ─────────────────────────────────────────────────────── */

export interface RegisterResult {
  /** Always true for a well-formed submission: see the enumeration note. */
  ok: true
  /** The address the verification link went to, for the "check your inbox" page. */
  email: string
}

export async function registerCustomer(input: unknown, request: RequestMeta): Promise<RegisterResult> {
  const data = registerSchema.parse(input)
  if (data.website) return { ok: true, email: data.email }

  const limit = await hitRateLimit(
    `customer:register:${sha256(request.ip ?? "unknown").slice(0, 32)}`,
    RATE_LIMIT_POLICIES.customerRegister
  )
  if (!limit.allowed) {
    throw new ActionError("rate_limited", "Too many accounts have been created from here. Please try again later.")
  }

  const policyError = passwordPolicyError(data.password, { email: data.email, name: data.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })

  const db = getDb()
  const [existing] = await db.select().from(customers).where(eq(customers.email, data.email)).limit(1)

  if (existing) {
    // The address is taken. Answering "already registered" here would confirm
    // an account exists to anyone who asks, so the response is identical to a
    // successful registration — and the owner of the address is told, by
    // e-mail, that someone tried. They are the only person entitled to know.
    if (existing.emailVerifiedAt === null) {
      const token = await issueToken(db, existing.id, "verify_email", VERIFY_TTL_MINUTES)
      await notifyCustomerAccount("verify", { customer: toSummary(existing), token }).catch(() => undefined)
    } else {
      await notifyCustomerAccount("duplicate_registration", { customer: toSummary(existing) }).catch(() => undefined)
    }
    return { ok: true, email: data.email }
  }

  const passwordHash = await hashPassword(data.password)

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(customers)
      .values({
        email: data.email,
        name: data.name,
        phone: data.phone,
        company: data.company,
        passwordHash,
        // Unverified. Nothing the request sent can change that.
        emailVerifiedAt: null,
        status: "active",
      })
      .returning()

    const token = await issueToken(tx, row.id, "verify_email", VERIFY_TTL_MINUTES)
    return { row, token }
  })

  await notifyCustomerAccount("verify", { customer: toSummary(created.row), token: created.token }).catch(() => undefined)
  return { ok: true, email: data.email }
}

/* ── Verification ─────────────────────────────────────────────────────── */

export async function verifyCustomerEmail(token: string): Promise<CustomerSummary> {
  const consumed = await consumeToken(token, "verify_email")
  if (!consumed) {
    throw new ActionError("invalid", "This verification link has expired or has already been used.")
  }

  const [row] = await getDb()
    .update(customers)
    .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(customers.id, consumed.customerId))
    .returning()

  if (!row) throw new ActionError("not_found", "That account no longer exists.")

  await notifyCustomerAccount("welcome", { customer: toSummary(row) }).catch(() => undefined)
  return toSummary(row)
}

export async function resendVerification(input: unknown, request: RequestMeta): Promise<void> {
  const data = resendVerificationSchema.parse(input)

  const limit = await hitRateLimit(
    `customer:verify:${sha256(data.email).slice(0, 32)}`,
    RATE_LIMIT_POLICIES.customerVerifyResend
  )
  // Silent on refusal: saying "too many for this address" would confirm the
  // address has an account.
  if (!limit.allowed) return
  await hitRateLimit(`customer:verify:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`, RATE_LIMIT_POLICIES.customerVerifyResend)

  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.email, data.email)).limit(1)
  if (!customer || customer.emailVerifiedAt !== null) return

  const token = await issueToken(db, customer.id, "verify_email", VERIFY_TTL_MINUTES)
  await notifyCustomerAccount("verify", { customer: toSummary(customer), token }).catch(() => undefined)
}

/* ── Sign in ──────────────────────────────────────────────────────────── */

export interface SignInResult {
  customer: CustomerSummary
  token: string
  expiresAt: Date
  persistent: boolean
}

const BAD_CREDENTIALS = "That e-mail address and password do not match."

export async function signInCustomer(input: unknown, request: RequestMeta): Promise<SignInResult> {
  const data = signInSchema.parse(input)
  const ipKey = sha256(request.ip ?? "unknown").slice(0, 32)

  const byIp = await hitRateLimit(`customer:login:ip:${ipKey}`, RATE_LIMIT_POLICIES.customerLoginIp)
  const byAccount = await hitRateLimit(
    `customer:login:acct:${sha256(data.email).slice(0, 32)}:${ipKey}`,
    RATE_LIMIT_POLICIES.customerLoginAccount
  )
  if (!byIp.allowed || !byAccount.allowed) {
    throw new ActionError("rate_limited", "Too many sign-in attempts. Please wait a few minutes and try again.")
  }

  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.email, data.email)).limit(1)

  // The password is verified even when no account exists, against a dummy
  // hash, so a wrong address and a wrong password take the same time. Without
  // it, response timing alone reveals which addresses are registered.
  const stored = customer?.passwordHash ?? null
  const matches = await verifyPassword(data.password, stored)

  if (!customer || !matches) {
    if (customer) {
      await db
        .update(customers)
        .set({ failedAttempts: sql`${customers.failedAttempts} + 1`, updatedAt: new Date() })
        .where(eq(customers.id, customer.id))
    }
    throw new ActionError("invalid", BAD_CREDENTIALS)
  }

  if (customer.status !== "active") {
    throw new ActionError("forbidden", "This account is not active. Please contact support.")
  }

  if (customer.emailVerifiedAt === null) {
    // A distinct, actionable error: at this point the password was correct, so
    // the person already knows the account exists. Nothing is leaked.
    throw new ActionError(
      "forbidden",
      "Please verify your e-mail address before signing in. We can send the link again."
    )
  }

  const persistent = data.remember === true

  const session = await db.transaction(async (tx) => {
    const created = await createCustomerSession(tx, customer.id, { persistent, request })
    await tx
      .update(customers)
      .set({ failedAttempts: 0, lockedUntil: null, lastSignedInAt: new Date(), updatedAt: new Date() })
      .where(eq(customers.id, customer.id))

    // An upgrade of the stored hash's cost parameters, done while the password
    // is in hand and known correct.
    if (passwordNeedsRehash(customer.passwordHash)) {
      const rehashed = await hashPassword(data.password)
      await tx.update(customers).set({ passwordHash: rehashed }).where(eq(customers.id, customer.id))
    }
    return created
  })

  // Orders placed as a guest with this address now belong to the account.
  await adoptGuestOrders(customer.id, customer.email).catch(() => undefined)

  return { customer: toSummary(customer), token: session.token, expiresAt: session.expiresAt, persistent }
}

/**
 * Attaches past guest orders to a newly signed-in account.
 *
 * Only orders with no owner and a matching address, and only once the address
 * has been verified — which it has, because sign-in requires it. Without that
 * condition this would hand one person's orders to anyone who registered their
 * address.
 */
async function adoptGuestOrders(customerId: string, email: string): Promise<void> {
  await getDb()
    .update(orders)
    .set({ customerId })
    .where(and(isNull(orders.customerId), eq(orders.customerEmail, email)))
}

/* ── Password recovery ────────────────────────────────────────────────── */

export async function requestPasswordReset(input: unknown, request: RequestMeta): Promise<void> {
  const data = forgotPasswordSchema.parse(input)

  const byAccount = await hitRateLimit(
    `customer:reset:${sha256(data.email).slice(0, 32)}`,
    RATE_LIMIT_POLICIES.customerResetRequest
  )
  const byIp = await hitRateLimit(
    `customer:reset:ip:${sha256(request.ip ?? "unknown").slice(0, 32)}`,
    RATE_LIMIT_POLICIES.customerResetRequest
  )
  // Returns quietly either way: the caller always shows the same message.
  if (!byAccount.allowed || !byIp.allowed) return

  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.email, data.email)).limit(1)
  if (!customer || customer.status !== "active") return

  const token = await issueToken(db, customer.id, "password_reset", RESET_TTL_MINUTES)
  await notifyCustomerAccount("reset", {
    customer: toSummary(customer),
    token,
    expiresInMinutes: RESET_TTL_MINUTES,
  }).catch(() => undefined)
}

export async function resetCustomerPassword(input: unknown, request: RequestMeta): Promise<void> {
  const data = resetPasswordSchema.parse(input)

  const limit = await hitRateLimit(
    `customer:reset-submit:${sha256(request.ip ?? "unknown").slice(0, 32)}`,
    RATE_LIMIT_POLICIES.customerResetSubmit
  )
  if (!limit.allowed) throw new ActionError("rate_limited", "Too many attempts. Please request a new link.")

  const consumed = await consumeToken(data.token, "password_reset")
  if (!consumed) throw new ActionError("invalid", "This reset link has expired or has already been used.")

  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.id, consumed.customerId)).limit(1)
  if (!customer) throw new ActionError("invalid", "This reset link is no longer valid.")

  const policyError = passwordPolicyError(data.password, { email: customer.email, name: customer.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })

  const passwordHash = await hashPassword(data.password)

  await db.transaction(async (tx) => {
    await tx
      .update(customers)
      .set({
        passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        // Completing a reset proves control of the inbox, so an account that
        // was never verified becomes verified here rather than being left in
        // a state where the person can reset but not sign in.
        emailVerifiedAt: customer.emailVerifiedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customer.id))

    // Everyone holding a session for this account is signed out — including
    // whoever prompted the reset.
    await revokeAllCustomerSessions(tx, customer.id)
  })

  await notifyCustomerAccount("password_changed", { customer: toSummary(customer) }).catch(() => undefined)
}

/* ── Signed-in account management ─────────────────────────────────────── */

export async function changeCustomerPassword(
  customerId: string,
  input: unknown,
  request: RequestMeta
): Promise<void> {
  const data = changePasswordSchema.parse(input)

  const limit = await hitRateLimit(`customer:pwchange:${customerId}`, RATE_LIMIT_POLICIES.passwordChange)
  if (!limit.allowed) throw new ActionError("rate_limited", "Too many attempts. Please wait a few minutes.")

  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1)
  if (!customer) throw new ActionError("not_found", "That account no longer exists.")

  if (!(await verifyPassword(data.currentPassword, customer.passwordHash))) {
    throw new ActionError("invalid", "Your current password is not correct.", {
      currentPassword: ["That is not your current password."],
    })
  }

  const policyError = passwordPolicyError(data.password, { email: customer.email, name: customer.name })
  if (policyError) throw new ActionError("invalid", policyError, { password: [policyError] })

  const passwordHash = await hashPassword(data.password)
  await db.transaction(async (tx) => {
    await tx.update(customers).set({ passwordHash, updatedAt: new Date() }).where(eq(customers.id, customerId))
    await revokeAllCustomerSessions(tx, customerId)
  })

  await notifyCustomerAccount("password_changed", { customer: toSummary(customer) }).catch(() => undefined)
  void request
}

export async function updateCustomerProfile(customerId: string, input: unknown): Promise<CustomerSummary> {
  const data = updateProfileSchema.parse(input)
  // The address is deliberately not editable here: changing it would need a
  // fresh verification round, and a half-done change leaves an account whose
  // owner cannot be reached.
  const [row] = await getDb()
    .update(customers)
    .set({ name: data.name, phone: data.phone, company: data.company, updatedAt: new Date() })
    .where(eq(customers.id, customerId))
    .returning()
  if (!row) throw new ActionError("not_found", "That account no longer exists.")
  return toSummary(row)
}

/** A customer's own orders. The id comes from the session, never from a request. */
export async function readCustomerOrders(customerId: string) {
  return getDb()
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      mode: orders.mode,
      totalAmount: orders.totalAmount,
      placedAt: orders.placedAt,
      accessToken: orders.accessToken,
    })
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(sql`${orders.createdAt} desc`)
    .limit(100)
}
