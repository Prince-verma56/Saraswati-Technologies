import "server-only"
import { and, eq, lt, or } from "drizzle-orm"
import { cookies } from "next/headers"
import { getDb, type Executor } from "../db/client"
import { customers, customerSessions } from "../db/schema"
import { isProduction } from "../env"
import type { RequestMeta } from "../request-context"
import { generateToken, hashToken } from "./crypto"

/**
 * Customer sessions.
 *
 * The same shape as the administrator's, for the same reasons: the browser
 * holds a random 256-bit token in an HttpOnly cookie and the database stores
 * only its SHA-256, so a leaked database yields no usable session. Every
 * request re-reads the account, which is what makes a suspension take effect
 * immediately rather than at the next sign-in.
 *
 * It is a *separate* cookie and a separate table from the admin session. The
 * two are never interchangeable: a customer cookie presented to the admin
 * panel resolves to nothing, because the admin resolver reads a different
 * table entirely. That is the property worth protecting, and keeping the two
 * apart is cheaper than policing a shared one.
 */
export const CUSTOMER_SESSION_POLICY = {
  standard: { absoluteSeconds: 24 * 60 * 60, idleSeconds: 4 * 60 * 60 },
  persistent: { absoluteSeconds: 60 * 24 * 60 * 60, idleSeconds: 14 * 24 * 60 * 60 },
  touchIntervalSeconds: 10 * 60,
} as const

/** `__Host-` binds the cookie to this exact origin over HTTPS (production only). */
export function customerCookieName(): string {
  return isProduction() ? "__Host-st_customer_session" : "st_customer_session"
}

export interface CustomerIdentity {
  sessionId: string
  customer: {
    id: string
    email: string
    name: string
    phone: string
    company: string
    emailVerified: boolean
    createdAt: Date
  }
}

export async function createCustomerSession(
  executor: Executor,
  customerId: string,
  options: { persistent: boolean; request: RequestMeta }
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken()
  const policy = options.persistent ? CUSTOMER_SESSION_POLICY.persistent : CUSTOMER_SESSION_POLICY.standard
  const expiresAt = new Date(Date.now() + policy.absoluteSeconds * 1000)
  await executor.insert(customerSessions).values({
    id: hashToken(token),
    customerId,
    persistent: options.persistent,
    expiresAt,
    ipAddress: options.request.ip,
    userAgent: options.request.userAgent,
  })
  return { token, expiresAt }
}

export async function setCustomerCookie(token: string, expiresAt: Date, persistent: boolean): Promise<void> {
  const store = await cookies()
  store.set(customerCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    // Without "remember me" this is a browser-session cookie.
    ...(persistent ? { expires: expiresAt } : {}),
    priority: "high",
  })
}

export async function clearCustomerCookie(): Promise<void> {
  const store = await cookies()
  store.set(customerCookieName(), "", {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
}

export async function readCustomerToken(): Promise<string | null> {
  const value = (await cookies()).get(customerCookieName())?.value
  return value && value.length >= 32 && value.length <= 128 ? value : null
}

/**
 * Resolves a token to the signed-in customer, enforcing both expiries and the
 * account status. An expired session is deleted rather than merely refused, so
 * the table does not accumulate them.
 */
export async function resolveCustomerSession(token: string): Promise<CustomerIdentity | null> {
  const db = getDb()
  const id = hashToken(token)

  const [row] = await db
    .select({ session: customerSessions, customer: customers })
    .from(customerSessions)
    .innerJoin(customers, eq(customers.id, customerSessions.customerId))
    .where(eq(customerSessions.id, id))
    .limit(1)

  if (!row) return null

  const now = Date.now()
  const policy = row.session.persistent ? CUSTOMER_SESSION_POLICY.persistent : CUSTOMER_SESSION_POLICY.standard
  const idleDeadline = row.session.lastSeenAt.getTime() + policy.idleSeconds * 1000

  if (row.session.expiresAt.getTime() <= now || idleDeadline <= now) {
    await db.delete(customerSessions).where(eq(customerSessions.id, id))
    return null
  }

  // A suspended account loses its sessions at once, not at next sign-in.
  if (row.customer.status !== "active") {
    await db.delete(customerSessions).where(eq(customerSessions.customerId, row.customer.id))
    return null
  }

  // Touched at most every few minutes: a write on every page view would turn
  // reading a page into a database write for no benefit.
  if (now - row.session.lastSeenAt.getTime() > CUSTOMER_SESSION_POLICY.touchIntervalSeconds * 1000) {
    await db.update(customerSessions).set({ lastSeenAt: new Date() }).where(eq(customerSessions.id, id))
  }

  return {
    sessionId: id,
    customer: {
      id: row.customer.id,
      email: row.customer.email,
      name: row.customer.name,
      phone: row.customer.phone,
      company: row.customer.company,
      emailVerified: row.customer.emailVerifiedAt !== null,
      createdAt: row.customer.createdAt,
    },
  }
}

/** The signed-in customer, or null. The one way a page asks. */
export async function currentCustomer(): Promise<CustomerIdentity | null> {
  const token = await readCustomerToken()
  return token ? resolveCustomerSession(token) : null
}

/**
 * Ends every session for an account.
 *
 * Called after a password change or reset: whoever knew the old password —
 * including an attacker who still holds a stolen cookie — is signed out.
 */
export async function revokeAllCustomerSessions(executor: Executor, customerId: string): Promise<void> {
  await executor.delete(customerSessions).where(eq(customerSessions.customerId, customerId))
}

export async function revokeCustomerSession(sessionId: string): Promise<void> {
  await getDb().delete(customerSessions).where(eq(customerSessions.id, sessionId))
}

/** Housekeeping: drops sessions that are past either deadline. */
export async function pruneCustomerSessions(): Promise<number> {
  const now = new Date()
  const idleCutoff = new Date(now.getTime() - CUSTOMER_SESSION_POLICY.persistent.idleSeconds * 1000)
  const result = await getDb()
    .delete(customerSessions)
    .where(or(lt(customerSessions.expiresAt, now), and(lt(customerSessions.lastSeenAt, idleCutoff))))
    .returning({ id: customerSessions.id })
  return result.length
}
