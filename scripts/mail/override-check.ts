/**
 * Proves the demo recipient override: with EMAIL_DEMO_MODE on, a message
 * addressed to a customer is delivered to the test inbox instead, and the
 * delivery log records both the real intent and where it actually went.
 *
 * Run: npx tsx --conditions=react-server scripts/mail/override-check.ts
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()
process.env.EMAIL_DEMO_MODE = "true"

async function main() {
  const { sendTemplate, demoRecipient, emailDemoMode } = await import("@/lib/server/email/service")
  const { demoPlaceholders } = await import("@/lib/server/email/samples")
  const { getDb } = await import("@/lib/server/db/client")
  const { emailLog } = await import("@/lib/server/db/schema")
  const { eq } = await import("drizzle-orm")

  const REAL_CUSTOMER = "a.real.customer@some-other-domain.example"
  console.log("demo mode        :", emailDemoMode())
  console.log("addressed to     :", REAL_CUSTOMER)
  console.log("test inbox       :", demoRecipient())

  const dedupeKey = `override-check:${Date.now()}`
  const result = await sendTemplate({
    key: "payment_successful",
    to: REAL_CUSTOMER,
    data: demoPlaceholders(),
    dedupeKey,
  })

  console.log("\ndelivered to     :", result.deliveredTo)
  console.log("subject          :", result.subject)

  const [row] = await getDb().select().from(emailLog).where(eq(emailLog.dedupeKey, dedupeKey))
  console.log("logged recipient :", row?.toEmail)
  console.log("logged intent    :", (row?.context as { intendedRecipient?: string })?.intendedRecipient)

  const redirected = result.deliveredTo === demoRecipient() && result.deliveredTo !== REAL_CUSTOMER
  const prefixed = result.subject?.startsWith("[DEMO]")
  const loggedSafely = row?.toEmail === demoRecipient()

  console.log("\nredirected       :", redirected ? "YES" : "NO — THE OVERRIDE FAILED")
  console.log("[DEMO] prefix    :", prefixed ? "YES" : "NO")
  console.log("log is safe      :", loggedSafely ? "YES" : "NO")

  // Repeat the exact same send: the unique dedupe key must refuse it.
  const again = await sendTemplate({ key: "payment_successful", to: REAL_CUSTOMER, data: demoPlaceholders(), dedupeKey })
  console.log("duplicate send   :", again.skipped === "duplicate" ? "refused (correct)" : `NOT refused — ${again.skipped ?? "sent again"}`)

  if (!redirected || !prefixed || !loggedSafely || again.skipped !== "duplicate") process.exit(1)
  console.log("\nAll override guarantees hold.")
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
