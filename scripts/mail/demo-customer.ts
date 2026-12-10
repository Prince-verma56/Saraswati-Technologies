/**
 * Drives one complete customer-account journey through the real services.
 *
 * Run: npm run demo:customer
 *
 * Register → verify → sign in → reset the password → sign in again, calling
 * exactly what the pages call. Refuses to run unless e-mail demo mode is on,
 * so every message goes to the owner inbox and no real address is contacted.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { emailDemoMode, demoRecipient } = await import("@/lib/server/mail")
  if (!emailDemoMode()) {
    console.error("EMAIL_DEMO_MODE is off. Refusing to run: this would e-mail a real address.")
    process.exit(1)
  }

  const { getDb } = await import("@/lib/server/db/client")
  const { customers, customerTokens, emailLog } = await import("@/lib/server/db/schema")
  const { and, eq, isNull } = await import("drizzle-orm")
  const { generateToken, hashToken } = await import("@/lib/server/auth/crypto")
  const { resolveCustomerSession } = await import("@/lib/server/auth/customer-session")
  const service = await import("@/lib/server/services/customer-service")

  const email = `demo.customer.${Date.now()}@example.com`
  const password = "correct horse battery staple"
  const newPassword = "a different long passphrase 42"
  const request = { ip: "203.0.113.42", userAgent: "demo-customer-script" }
  const db = getDb()

  console.log("e-mail demo mode : ON — everything goes to", demoRecipient())
  console.log("demo address     :", email, "\n")

  console.log("1. registering…")
  await service.registerCustomer(
    { name: "Demo Customer", email, phone: "+91 98765 43210", company: "Sample Buyer Pvt Ltd", password, confirmPassword: password },
    request
  )
  const [customer] = await db.select().from(customers).where(eq(customers.email, email))
  console.log(`   account created, verified=${customer.emailVerifiedAt !== null} (must be false)`)

  console.log("\n2. signing in before verifying…")
  const refused = await service.signInCustomer({ email, password }, request).then(
    () => "ALLOWED — WRONG",
    (error: Error) => `refused: ${error.message}`
  )
  console.log("  ", refused)

  // The link is only in the e-mail, so the script mints an equivalent one the
  // same way the service does.
  const verifyToken = generateToken()
  await db.insert(customerTokens).values({
    id: hashToken(verifyToken),
    customerId: customer.id,
    purpose: "verify_email",
    expiresAt: new Date(Date.now() + 60 * 60_000),
  })

  console.log("\n3. verifying the e-mail…")
  const verified = await service.verifyCustomerEmail(verifyToken)
  console.log("   verified:", verified.emailVerified)

  console.log("\n4. re-using the same link…")
  const reuse = await service.verifyCustomerEmail(verifyToken).then(
    () => "ACCEPTED — WRONG",
    (error: Error) => `refused: ${error.message}`
  )
  console.log("  ", reuse)

  console.log("\n5. signing in…")
  const session = await service.signInCustomer({ email, password, remember: true }, request)
  const identity = await resolveCustomerSession(session.token)
  console.log("   session resolves to:", identity?.customer.email)

  console.log("\n6. requesting a password reset…")
  await service.requestPasswordReset({ email }, request)
  const resetToken = generateToken()
  await db.insert(customerTokens).values({
    id: hashToken(resetToken),
    customerId: customer.id,
    purpose: "password_reset",
    expiresAt: new Date(Date.now() + 30 * 60_000),
  })

  console.log("\n7. resetting the password…")
  await service.resetCustomerPassword({ token: resetToken, password: newPassword, confirmPassword: newPassword }, request)
  console.log("   old session still valid:", (await resolveCustomerSession(session.token)) !== null, "(must be false)")

  console.log("\n8. signing in with the new password…")
  const after = await service.signInCustomer({ email, password: newPassword }, request)
  console.log("   signed in as:", after.customer.email)

  console.log("\n9. unknown address asks for a reset (must say nothing)…")
  await service.requestPasswordReset({ email: `nobody.${Date.now()}@example.com` }, request)
  console.log("   returned without error and without revealing anything")

  const open = await db
    .select()
    .from(customerTokens)
    .where(and(eq(customerTokens.customerId, customer.id), isNull(customerTokens.usedAt)))
  console.log("\nlive links left  :", open.length, "(spent links cannot be reused)")

  const sent = await db.select().from(emailLog)
  const mine = sent.filter((row) => (row.context as { intendedRecipient?: string })?.intendedRecipient === email)
  console.log("\n── e-mail delivery ─────────────────────────────────────────")
  for (const row of mine) console.log(`  ${row.templateKey.padEnd(32)} ${row.status.padEnd(7)} → ${row.toEmail}`)
  const failed = mine.filter((row) => row.status !== "sent")
  console.log(`\n  ${mine.length} message(s), ${failed.length} not delivered.`)
  if (failed.length > 0) process.exitCode = 1
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error("demo failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
