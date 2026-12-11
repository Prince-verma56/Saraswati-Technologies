/**
 * Asks each gateway whether the configured credentials are accepted.
 *
 * Run: npm run payments:verify-credentials
 *
 * ## What it does, and what it cannot do
 *
 * Two calls, both read-only:
 *
 *  - **Razorpay** — `GET /v1/payments?count=1`, which lists nothing useful and
 *    exists here only because it answers 401 for a bad key and 200 for a good
 *    one.
 *  - **PayPal** — the OAuth2 client-credentials exchange, which is the same
 *    call every other PayPal request begins with.
 *
 * Neither creates an order, moves money, or changes anything at the provider.
 * There is no code path in this file that issues a POST to a payments endpoint.
 *
 * It reads `process.env` directly rather than going through the mode guard,
 * because its entire purpose is to check credentials *before* the mode is
 * switched — asking "would these work?" without first making them usable.
 *
 * It prints whether each credential was accepted. It never prints one.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const TIMEOUT_MS = 20_000

type Verdict =
  | { state: "ok"; detail: string }
  | { state: "rejected"; detail: string }
  | { state: "unconfigured"; detail: string }
  | { state: "unreachable"; detail: string }

function describe(label: string, verdict: Verdict): void {
  const mark =
    verdict.state === "ok" ? "PASS" : verdict.state === "unconfigured" ? "SKIP" : verdict.state === "rejected" ? "FAIL" : "????"
  console.log(`  [${mark}] ${label}`)
  console.log(`         ${verdict.detail}`)
}

async function checkRazorpay(): Promise<Verdict> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim()
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim()
  if (!keyId || !keySecret) {
    return { state: "unconfigured", detail: "RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is empty. Nothing to check." }
  }

  const kind = keyId.startsWith("rzp_live_") ? "live" : keyId.startsWith("rzp_test_") ? "test" : "unrecognised"
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64")

  let response: Response
  try {
    response = await fetch("https://api.razorpay.com/v1/payments?count=1", {
      method: "GET",
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    return {
      state: "unreachable",
      detail: `Could not reach api.razorpay.com (${error instanceof Error ? error.name : "unknown"}). This says nothing about the key.`,
    }
  }

  if (response.status === 401) {
    return { state: "rejected", detail: `Razorpay refused the ${kind} key pair (401). The id and secret do not match, or the secret has been rotated.` }
  }
  if (!response.ok) {
    return { state: "rejected", detail: `Razorpay answered ${response.status}. The key may be valid but the account is not accepting API calls.` }
  }
  return { state: "ok", detail: `Razorpay accepted the ${kind} key pair. The account is reachable and the API is authorised.` }
}

async function checkPayPal(which: "live" | "sandbox"): Promise<Verdict> {
  const clientId = (which === "live" ? process.env.PAYPAL_LIVE_CLIENT_ID : process.env.PAYPAL_SANDBOX_CLIENT_ID)?.trim()
  const clientSecret = (which === "live" ? process.env.PAYPAL_LIVE_CLIENT_SECRET : process.env.PAYPAL_SANDBOX_CLIENT_SECRET)?.trim()
  if (!clientId || !clientSecret) {
    return {
      state: "unconfigured",
      detail: `PAYPAL_${which.toUpperCase()}_CLIENT_ID or PAYPAL_${which.toUpperCase()}_CLIENT_SECRET is empty. Nothing to check.`,
    }
  }

  const base = which === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com"
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64")

  let response: Response
  try {
    response = await fetch(`${base}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    return {
      state: "unreachable",
      detail: `Could not reach ${base} (${error instanceof Error ? error.name : "unknown"}). This says nothing about the credentials.`,
    }
  }

  if (response.status === 401) {
    return { state: "rejected", detail: `PayPal refused the ${which} client credentials (401). Check they belong to the ${which} application.` }
  }
  if (!response.ok) {
    return { state: "rejected", detail: `PayPal answered ${response.status} to the token request.` }
  }

  // The token itself is a credential: its scopes are useful, its value is not.
  const body = (await response.json()) as { scope?: string; expires_in?: number }
  const scopes = (body.scope ?? "").split(" ").filter(Boolean)
  const canCapture = scopes.some((scope) => scope.includes("payments") || scope.includes("checkout"))
  return {
    state: "ok",
    detail:
      `PayPal issued a ${which} access token (${scopes.length} scopes, valid ${body.expires_in ?? "?"}s). ` +
      (canCapture ? "Payment scopes are present." : "No payment scope was granted — check the app's features in the dashboard."),
  }
}

async function main(): Promise<void> {
  console.log("Checking whether each gateway accepts the configured credentials.")
  console.log("Read-only: no order is created, no money moves, no refund is issued.\n")

  const [razorpay, paypalLive, paypalSandbox] = await Promise.all([
    checkRazorpay(),
    checkPayPal("live"),
    checkPayPal("sandbox"),
  ])

  describe("Razorpay API", razorpay)
  describe("PayPal Live OAuth", paypalLive)
  describe("PayPal Sandbox OAuth", paypalSandbox)

  console.log("\nAuthentication is not readiness: a webhook still has to be registered,")
  console.log("and live payments still need PAYMENT_MODE=live and ENABLE_LIVE_PAYMENTS=true.")
  console.log("Run `npm run payments:readiness` for the full list.")

  const rejected = [razorpay, paypalLive, paypalSandbox].some((verdict) => verdict.state === "rejected")
  process.exit(rejected ? 1 : 0)
}

main().catch((error) => {
  console.error("credential check failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
