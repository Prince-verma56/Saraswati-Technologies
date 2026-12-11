/**
 * Reports what stands between this environment and taking real money.
 *
 * Run: npm run payments:readiness
 *
 * Reads configuration and prints findings. It changes nothing, contacts no
 * provider, and never prints a credential — only whether one is present and
 * whether it matches the mode.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { liveReadiness, paymentConfigStatus } = await import("@/lib/server/payments/config")
  const { paymentMode, livePaymentsEnabled, usesRealGateway } = await import("@/lib/server/env")

  const status = paymentConfigStatus()
  console.log("── configuration ───────────────────────────────────────────")
  console.log("  PAYMENT_MODE          :", paymentMode())
  console.log("  real gateway in use   :", usesRealGateway() ? "yes" : "no (simulated)")
  console.log("  real money can move   :", livePaymentsEnabled() ? "YES" : "no")
  console.log("  Razorpay usable       :", status.razorpayConfigured, status.razorpayWebhookConfigured ? "(webhook set)" : "(no webhook)")
  console.log("  PayPal usable         :", status.paypalConfigured, `(${status.paypalEnvironment})`, status.paypalWebhookConfigured ? "(webhook set)" : "(no webhook)")
  console.log("  PayPal currency       :", status.paypalCurrency)

  const { razorpayUnavailableReason } = await import("@/lib/server/payments/config")
  const why = razorpayUnavailableReason()
  if (why) console.log("  Razorpay note         :", why)

  const { ready, issues } = liveReadiness()
  console.log("\n── before live payments ────────────────────────────────────")
  for (const issue of issues) {
    console.log(`\n  [${issue.blocking ? "BLOCKER" : "check  "}] ${issue.area}`)
    console.log(`      ${issue.problem}`)
    console.log(`      → ${issue.action}`)
  }
  console.log(`\n  ${ready ? "No blockers remain." : "Blockers remain; live payments would not work correctly."}`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("readiness check failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
