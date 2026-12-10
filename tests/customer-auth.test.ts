import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { and, eq, isNull } from "drizzle-orm"
import { safeRedirect } from "@/lib/admin/validation/customer-auth"
import { getDb } from "@/lib/server/db/client"
import { customers, customerSessions, customerTokens, emailLog, orders } from "@/lib/server/db/schema"
import { hashToken } from "@/lib/server/auth/crypto"
import { resolveCustomerSession } from "@/lib/server/auth/customer-session"
import {
  changeCustomerPassword,
  readCustomerOrders,
  registerCustomer,
  requestPasswordReset,
  resendVerification,
  resetCustomerPassword,
  signInCustomer,
  updateCustomerProfile,
  verifyCustomerEmail,
} from "@/lib/server/services/customer-service"

/**
 * Customer authentication.
 *
 * The tests that matter here are the ones about what the system *refuses* to
 * do or say: sign in an unverified account, accept a link twice, admit that an
 * address is registered, or let one customer see another's orders.
 */

let seq = 0
const freshEmail = () => `demo.customer.${Date.now()}.${(seq += 1)}@example.com`
const fromNewAddress = () => ({ ip: `203.0.113.${(seq % 240) + 1}`, userAgent: "node-test" })
const PASSWORD = "correct horse battery staple"
const NEW_PASSWORD = "a different long passphrase 42"

async function register(email: string, overrides: Record<string, unknown> = {}) {
  return registerCustomer(
    { name: "Demo Customer", email, phone: "", company: "", password: PASSWORD, confirmPassword: PASSWORD, ...overrides },
    fromNewAddress()
  )
}

/** The raw token is only ever in the e-mail, so tests read the row directly. */
async function latestToken(email: string, purpose: "verify_email" | "password_reset") {
  const db = getDb()
  const [customer] = await db.select().from(customers).where(eq(customers.email, email)).limit(1)
  assert.ok(customer, "the account should exist")
  const rows = await db
    .select()
    .from(customerTokens)
    .where(and(eq(customerTokens.customerId, customer.id), eq(customerTokens.purpose, purpose)))
  return { customer, rows }
}

/**
 * Tokens are stored hashed, so a test cannot read one back. It mints the same
 * way the service does and inserts it, which exercises every consumption rule
 * without needing the plaintext from the e-mail.
 */
async function mintToken(customerId: string, purpose: "verify_email" | "password_reset", ttlMinutes = 30) {
  const { generateToken } = await import("@/lib/server/auth/crypto")
  const token = generateToken()
  await getDb()
    .insert(customerTokens)
    .values({
      id: hashToken(token),
      customerId,
      purpose,
      expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
    })
  return token
}

describe("registration", () => {
  it("stores a hash, never the password, and leaves the account unverified", async () => {
    const email = freshEmail()
    await register(email)
    const [row] = await getDb().select().from(customers).where(eq(customers.email, email))
    assert.ok(row)
    assert.notEqual(row.passwordHash, PASSWORD)
    assert.ok(row.passwordHash.length > 40, "a hash, not a password")
    assert.ok(!row.passwordHash.includes(PASSWORD))
    assert.equal(row.emailVerifiedAt, null, "a new account is not verified")
  })

  it("cannot be used to grant administrative access", async () => {
    const email = freshEmail()
    // Fields that do not exist on the model cannot be set by a payload.
    await register(email, { role: "super_admin", isAdmin: true, status: "superuser", emailVerifiedAt: new Date() })
    const [row] = await getDb().select().from(customers).where(eq(customers.email, email))
    assert.equal(row.status, "active", "status is the server's to set")
    assert.equal(row.emailVerifiedAt, null, "verification cannot be claimed by the request")
    assert.ok(!("role" in row), "a customer row has no role at all")
  })

  it("issues exactly one live verification link", async () => {
    const email = freshEmail()
    await register(email)
    const { rows } = await latestToken(email, "verify_email")
    assert.equal(rows.filter((row) => row.usedAt === null).length, 1)
  })

  it("answers a duplicate address exactly as it answers a new one", async () => {
    const email = freshEmail()
    const first = await register(email)
    const second = await register(email)
    // Identical responses: the endpoint is not an account-existence oracle.
    assert.deepEqual(first, second)
    const rows = await getDb().select().from(customers).where(eq(customers.email, email))
    assert.equal(rows.length, 1, "no second account was created")
  })

  it("refuses a password that is too short", async () => {
    await assert.rejects(register(freshEmail(), { password: "short", confirmPassword: "short" }))
  })

  it("refuses mismatched confirmation", async () => {
    await assert.rejects(register(freshEmail(), { confirmPassword: "something else entirely" }))
  })

  it("refuses an invalid address", async () => {
    await assert.rejects(register("not-an-email"))
  })

  it("stores nothing for a bot that fills the honeypot", async () => {
    const email = freshEmail()
    await register(email, { website: "http://spam.example" })
    const rows = await getDb().select().from(customers).where(eq(customers.email, email))
    assert.equal(rows.length, 0)
  })
})

describe("e-mail verification", () => {
  it("verifies once, and refuses the same link a second time", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const token = await mintToken(customer.id, "verify_email", 60)

    const verified = await verifyCustomerEmail(token)
    assert.equal(verified.emailVerified, true)

    await assert.rejects(verifyCustomerEmail(token), /expired or has already been used/i)
  })

  it("refuses an expired link", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const token = await mintToken(customer.id, "verify_email", -5)
    await assert.rejects(verifyCustomerEmail(token), /expired or has already been used/i)
  })

  it("refuses a token that was never issued", async () => {
    await assert.rejects(verifyCustomerEmail("a".repeat(48)), /expired or has already been used/i)
  })

  it("stays quiet when asked to resend for an unknown address", async () => {
    // No throw, and nothing that distinguishes known from unknown.
    await resendVerification({ email: freshEmail() }, fromNewAddress())
  })
})

describe("sign in", () => {
  async function verifiedAccount() {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await verifyCustomerEmail(await mintToken(customer.id, "verify_email", 60))
    return { email, customerId: customer.id }
  }

  it("refuses an unverified account, and says what to do", async () => {
    const email = freshEmail()
    await register(email)
    await assert.rejects(
      signInCustomer({ email, password: PASSWORD }, fromNewAddress()),
      /verify your e-mail/i
    )
  })

  it("signs in a verified account and issues a session", async () => {
    const { email } = await verifiedAccount()
    const result = await signInCustomer({ email, password: PASSWORD }, fromNewAddress())
    assert.equal(result.customer.emailVerified, true)
    assert.ok(result.token.length >= 32)

    const identity = await resolveCustomerSession(result.token)
    assert.ok(identity)
    assert.equal(identity.customer.email, email)
  })

  it("stores only the session's digest, never the cookie value", async () => {
    const { email } = await verifiedAccount()
    const result = await signInCustomer({ email, password: PASSWORD }, fromNewAddress())
    const rows = await getDb().select().from(customerSessions).where(eq(customerSessions.id, hashToken(result.token)))
    assert.equal(rows.length, 1)
    assert.notEqual(rows[0].id, result.token)
  })

  it("gives the same answer for a wrong password and an unknown address", async () => {
    const { email } = await verifiedAccount()
    const wrongPassword = await signInCustomer({ email, password: "not the password at all" }, fromNewAddress()).catch(
      (error: Error) => error.message
    )
    const unknown = await signInCustomer({ email: freshEmail(), password: PASSWORD }, fromNewAddress()).catch(
      (error: Error) => error.message
    )
    assert.equal(wrongPassword, unknown, "the two must be indistinguishable")
  })

  it("adopts the customer's own past guest orders, and nobody else's", async () => {
    const { email, customerId } = await verifiedAccount()
    const db = getDb()
    const mine = await db
      .insert(orders)
      .values({
        orderNumber: `ST-DEMO-T${Date.now() % 100000}`,
        mode: "demo",
        customerName: "Demo Customer",
        customerEmail: email,
        accessToken: `tok-mine-${Date.now()}`,
      })
      .returning({ id: orders.id })
    const theirs = await db
      .insert(orders)
      .values({
        orderNumber: `ST-DEMO-O${Date.now() % 100000}`,
        mode: "demo",
        customerName: "Someone Else",
        customerEmail: "someone.else@example.com",
        accessToken: `tok-theirs-${Date.now()}`,
      })
      .returning({ id: orders.id })

    await signInCustomer({ email, password: PASSWORD }, fromNewAddress())

    const [adopted] = await db.select().from(orders).where(eq(orders.id, mine[0].id))
    const [untouched] = await db.select().from(orders).where(eq(orders.id, theirs[0].id))
    assert.equal(adopted.customerId, customerId)
    assert.equal(untouched.customerId, null, "another address's order is never adopted")

    const visible = await readCustomerOrders(customerId)
    assert.ok(visible.some((order) => order.id === mine[0].id))
    assert.ok(!visible.some((order) => order.id === theirs[0].id), "customers see only their own orders")
  })
})

describe("password recovery", () => {
  it("says nothing about whether an address is registered", async () => {
    // Neither call throws, and neither returns anything to tell them apart.
    const unknown = await requestPasswordReset({ email: freshEmail() }, fromNewAddress())
    const email = freshEmail()
    await register(email)
    const known = await requestPasswordReset({ email }, fromNewAddress())
    assert.deepEqual(unknown, known)
  })

  it("resets the password, and the link cannot be used twice", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const token = await mintToken(customer.id, "password_reset", 30)

    await resetCustomerPassword(
      { token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
      fromNewAddress()
    )

    await assert.rejects(
      resetCustomerPassword({ token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }, fromNewAddress()),
      /expired or has already been used/i
    )
  })

  it("refuses an expired reset link", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const token = await mintToken(customer.id, "password_reset", -1)
    await assert.rejects(
      resetCustomerPassword({ token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }, fromNewAddress()),
      /expired or has already been used/i
    )
  })

  it("signs out every device and lets the new password in", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await verifyCustomerEmail(await mintToken(customer.id, "verify_email", 60))

    const session = await signInCustomer({ email, password: PASSWORD }, fromNewAddress())
    assert.ok(await resolveCustomerSession(session.token))

    await resetCustomerPassword(
      { token: await mintToken(customer.id, "password_reset", 30), password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
      fromNewAddress()
    )

    assert.equal(await resolveCustomerSession(session.token), null, "the old session must be dead")
    await assert.rejects(signInCustomer({ email, password: PASSWORD }, fromNewAddress()), /do not match/i)
    const after = await signInCustomer({ email, password: NEW_PASSWORD }, fromNewAddress())
    assert.equal(after.customer.email, email)
  })

  it("verifies an account whose owner proved the inbox by resetting", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await resetCustomerPassword(
      { token: await mintToken(customer.id, "password_reset", 30), password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
      fromNewAddress()
    )
    const [row] = await getDb().select().from(customers).where(eq(customers.id, customer.id))
    assert.notEqual(row.emailVerifiedAt, null)
  })

  it("sends a security notice when a password changes", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await resetCustomerPassword(
      { token: await mintToken(customer.id, "password_reset", 30), password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
      fromNewAddress()
    )
    const sent = await getDb().select().from(emailLog)
    assert.ok(sent.some((row) => row.templateKey === "customer_password_changed"))
  })
})

describe("signed-in account management", () => {
  it("refuses a password change without the current password", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await assert.rejects(
      changeCustomerPassword(
        customer.id,
        { currentPassword: "not it", password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
        fromNewAddress()
      ),
      /current password/i
    )
  })

  it("updates a profile but never the verified address", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const updated = await updateCustomerProfile(customer.id, {
      name: "Renamed Customer",
      phone: "+91 90000 00000",
      company: "New Company",
      email: "attacker@example.com",
    })
    assert.equal(updated.name, "Renamed Customer")
    assert.equal(updated.email, email, "the address is not editable here")
  })
})

describe("redirects after sign-in cannot leave the site", () => {
  it("allows an ordinary internal path", () => {
    assert.equal(safeRedirect("/checkout"), "/checkout")
    assert.equal(safeRedirect("/account/orders"), "/account/orders")
  })

  it("refuses anything that resolves to another origin", () => {
    for (const hostile of [
      "https://evil.example/steal",
      "//evil.example",
      "/\\evil.example",
      "http://evil.example",
      "javascript:alert(1)",
      "/ok\r\nSet-Cookie: x=1",
    ]) {
      assert.equal(safeRedirect(hostile), "/account", `${hostile} must not be followed`)
    }
  })

  it("falls back rather than erroring on nothing", () => {
    assert.equal(safeRedirect(null), "/account")
    assert.equal(safeRedirect(undefined), "/account")
    assert.equal(safeRedirect(""), "/account")
  })
})

describe("sessions", () => {
  it("refuses a token that was never issued", async () => {
    assert.equal(await resolveCustomerSession("b".repeat(48)), null)
  })

  it("refuses a session once the account is suspended", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await verifyCustomerEmail(await mintToken(customer.id, "verify_email", 60))
    const session = await signInCustomer({ email, password: PASSWORD }, fromNewAddress())

    await getDb().update(customers).set({ status: "suspended" }).where(eq(customers.id, customer.id))
    assert.equal(await resolveCustomerSession(session.token), null, "suspension takes effect at once")

    const left = await getDb().select().from(customerSessions).where(eq(customerSessions.customerId, customer.id))
    assert.equal(left.length, 0, "and its sessions are gone")
  })

  it("expires a session rather than letting it linger", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    await verifyCustomerEmail(await mintToken(customer.id, "verify_email", 60))
    const session = await signInCustomer({ email, password: PASSWORD }, fromNewAddress())

    await getDb()
      .update(customerSessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(customerSessions.id, hashToken(session.token)))

    assert.equal(await resolveCustomerSession(session.token), null)
    const rows = await getDb().select().from(customerSessions).where(eq(customerSessions.id, hashToken(session.token)))
    assert.equal(rows.length, 0, "an expired session is deleted, not merely refused")
  })
})

describe("the token table keeps nothing replayable", () => {
  it("stores only digests", async () => {
    const email = freshEmail()
    await register(email)
    const { customer } = await latestToken(email, "verify_email")
    const token = await mintToken(customer.id, "password_reset", 30)
    const rows = await getDb()
      .select()
      .from(customerTokens)
      .where(and(eq(customerTokens.customerId, customer.id), isNull(customerTokens.usedAt)))
    assert.ok(rows.every((row) => row.id !== token), "the raw token is never stored")
    assert.ok(rows.some((row) => row.id === hashToken(token)))
  })
})
