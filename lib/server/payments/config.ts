import "server-only"
import type { PaymentProviderId } from "@/lib/payments/types"
import { getEnv, livePaymentsEnabled, paymentMode } from "../env"

/**
 * Which gateways are usable, and with which credentials.
 *
 * Nothing here returns a secret. The questions it answers — "is PayPal
 * configured?", "are we on sandbox or live?" — are the ones the checkout, the
 * admin status panel and the logs need, and all of them can be answered with a
 * boolean and a word.
 */

export type PayPalEnvironment = "sandbox" | "live"

/**
 * Sandbox unless live charging is actually authorised.
 *
 * Derived from the same two switches as everything else, so a half-configured
 * environment lands on sandbox rather than on production by accident. The
 * consequence of getting this backwards is a real charge during a rehearsal,
 * so it is derived in one place and never passed in.
 */
export function paypalEnvironment(): PayPalEnvironment {
  return livePaymentsEnabled() ? "live" : "sandbox"
}

export function paypalApiBase(): string {
  return paypalEnvironment() === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com"
}

interface PayPalCredentials {
  clientId: string
  clientSecret: string
  webhookId: string
}

/**
 * The credentials for the current environment, or null.
 *
 * Live and sandbox are separate variables and are never mixed: a sandbox run
 * cannot reach the live secret, which is the point of keeping both.
 */
export function paypalCredentials(): PayPalCredentials | null {
  const env = getEnv()
  const live = paypalEnvironment() === "live"
  const clientId = live ? env.PAYPAL_LIVE_CLIENT_ID : env.PAYPAL_SANDBOX_CLIENT_ID
  const clientSecret = live ? env.PAYPAL_LIVE_CLIENT_SECRET : env.PAYPAL_SANDBOX_CLIENT_SECRET
  const webhookId = live ? env.PAYPAL_LIVE_WEBHOOK_ID : env.PAYPAL_SANDBOX_WEBHOOK_ID
  if (!clientId || !clientSecret) return null
  return { clientId, clientSecret, webhookId: webhookId ?? "" }
}

interface RazorpayCredentials {
  keyId: string
  keySecret: string
  webhookSecret: string
}

/**
 * Razorpay credentials, refused when the key does not match the mode.
 *
 * Razorpay says which it is in the key itself: `rzp_live_` charges real cards,
 * `rzp_test_` does not. The two are interchangeable to every line of code
 * except this one, which is exactly why the check belongs here — a live key
 * left in a test environment takes real money from whoever walks through the
 * checkout, and nothing downstream would notice.
 *
 * So: a live key is refused unless live payments are actually enabled, and a
 * test key is refused in live mode, where it would silently accept orders that
 * never pay.
 */
export function razorpayCredentials(): RazorpayCredentials | null {
  const env = getEnv()
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null

  const isLiveKey = env.RAZORPAY_KEY_ID.startsWith("rzp_live_")
  if (isLiveKey && !livePaymentsEnabled()) return null
  if (!isLiveKey && livePaymentsEnabled()) return null

  return {
    keyId: env.RAZORPAY_KEY_ID,
    keySecret: env.RAZORPAY_KEY_SECRET,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? "",
  }
}

/** Why Razorpay is unavailable, for the admin status panel. Never a secret. */
export function razorpayUnavailableReason(): string | null {
  const env = getEnv()
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return "No key id or secret is configured."
  const isLiveKey = env.RAZORPAY_KEY_ID.startsWith("rzp_live_")
  if (isLiveKey && !livePaymentsEnabled()) {
    return "A live key is configured but live payments are not enabled. Use rzp_test_* keys for testing."
  }
  if (!isLiveKey && livePaymentsEnabled()) {
    return "Live payments are enabled but the configured key is a test key."
  }
  if (livePaymentsEnabled() && !env.RAZORPAY_WEBHOOK_SECRET) {
    return "No webhook secret, so a payment could not be confirmed if the customer closed the tab. Set RAZORPAY_WEBHOOK_SECRET."
  }
  return null
}

/** The same, for PayPal. Never a secret. */
export function paypalUnavailableReason(): string | null {
  const env = getEnv()
  const live = paypalEnvironment() === "live"
  const clientId = live ? env.PAYPAL_LIVE_CLIENT_ID : env.PAYPAL_SANDBOX_CLIENT_ID
  const clientSecret = live ? env.PAYPAL_LIVE_CLIENT_SECRET : env.PAYPAL_SANDBOX_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    return live ? "No live client id or secret is configured." : "No sandbox client id or secret is configured."
  }
  if (live && !env.PAYPAL_LIVE_WEBHOOK_ID) {
    return "No webhook id, so a PayPal callback could not be verified. Set PAYPAL_LIVE_WEBHOOK_ID."
  }
  return null
}

/** The currency PayPal is charged in. Never INR: an Indian merchant cannot settle it. */
export function paypalCurrency(): string {
  return getEnv().PAYPAL_CURRENCY
}

/**
 * Which providers may actually be offered. Safe to send to the browser.
 *
 * ## Why live mode also demands the webhook
 *
 * A gateway confirms a payment twice: once to the browser that is coming back,
 * and once to the server, by callback. Only the second is reliable — the first
 * is lost the moment a customer closes the tab, loses signal, or pays on a
 * phone and walks away.
 *
 * With credentials but no webhook verification value, a live checkout works
 * perfectly right up to the first person who does that: their money is taken
 * and their order never completes, and nothing in the application knows. So a
 * provider missing its webhook secret (Razorpay) or webhook id (PayPal) is not
 * offered at all while live.
 *
 * Test mode stays permissive on purpose: a rehearsal against sandbox keys is
 * how the flow gets exercised before a webhook exists to register.
 */
export function configuredProviders(): Partial<Record<PaymentProviderId, boolean>> {
  const razorpay = razorpayCredentials()
  const paypal = paypalCredentials()
  const live = livePaymentsEnabled()

  return {
    razorpay: razorpay !== null && (!live || Boolean(razorpay.webhookSecret)),
    paypal: paypal !== null && (!live || Boolean(paypal.webhookId)),
    demo: true,
  }
}

export interface PaymentConfigStatus {
  mode: "demo" | "test" | "live"
  liveEnabled: boolean
  paypalEnvironment: PayPalEnvironment
  paypalConfigured: boolean
  /** A webhook id is what makes PayPal webhook verification possible at all. */
  paypalWebhookConfigured: boolean
  paypalCurrency: string
  razorpayConfigured: boolean
  razorpayWebhookConfigured: boolean
}

/**
 * What the admin panel shows. Booleans and words only — a status screen must
 * never become a place credentials can be read back out of.
 */
export function paymentConfigStatus(): PaymentConfigStatus {
  const paypal = paypalCredentials()
  const razorpay = razorpayCredentials()
  return {
    mode: paymentMode(),
    liveEnabled: livePaymentsEnabled(),
    paypalEnvironment: paypalEnvironment(),
    paypalConfigured: paypal !== null,
    paypalWebhookConfigured: Boolean(paypal?.webhookId),
    paypalCurrency: paypalCurrency(),
    razorpayConfigured: razorpay !== null,
    razorpayWebhookConfigured: Boolean(razorpay?.webhookSecret),
  }
}

export interface LiveReadinessIssue {
  area: string
  problem: string
  /** What the owner does about it. Never a code change. */
  action: string
  /** A blocker stops live payments working at all; a warning is a risk. */
  blocking: boolean
}

/**
 * What still stands between this deployment and taking real money.
 *
 * Going live is a business decision, so this does not make it — it reports.
 * The point is that the list exists *before* a customer finds the gap, rather
 * than after: a missing webhook secret is invisible until the first person
 * closes the tab mid-payment and their order never completes.
 *
 * Nothing here reads or returns a credential; it reports only whether one is
 * present and whether it matches the mode.
 */
export function liveReadiness(): { ready: boolean; issues: LiveReadinessIssue[] } {
  const env = getEnv()
  const issues: LiveReadinessIssue[] = []

  // ── Razorpay ────────────────────────────────────────────────────────────
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    issues.push({
      area: "Razorpay",
      problem: "No key id or secret is configured.",
      action: "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the production secret store.",
      blocking: true,
    })
  } else if (!env.RAZORPAY_KEY_ID.startsWith("rzp_live_")) {
    issues.push({
      area: "Razorpay",
      problem: "The configured key is a test key.",
      action: "Replace it with the live key from the Razorpay dashboard.",
      blocking: true,
    })
  }

  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    issues.push({
      area: "Razorpay",
      problem:
        "No webhook secret. Payment confirmation would depend entirely on the customer's browser returning, " +
        "so an order would never complete if they closed the tab after paying.",
      action: "Create the webhook in the Razorpay dashboard and set RAZORPAY_WEBHOOK_SECRET.",
      blocking: true,
    })
  }

  // ── PayPal ──────────────────────────────────────────────────────────────
  const paypalLive = env.PAYPAL_LIVE_CLIENT_ID && env.PAYPAL_LIVE_CLIENT_SECRET
  if (!paypalLive) {
    issues.push({
      area: "PayPal",
      problem: "No live client id or secret. International payments would be unavailable.",
      action: "Add PAYPAL_LIVE_CLIENT_ID and PAYPAL_LIVE_CLIENT_SECRET, or accept Razorpay only.",
      blocking: false,
    })
  } else if (!env.PAYPAL_LIVE_WEBHOOK_ID) {
    issues.push({
      area: "PayPal",
      problem: "No webhook id, so a PayPal callback cannot be verified and will be ignored.",
      action: "Create the webhook in the PayPal dashboard and set PAYPAL_LIVE_WEBHOOK_ID.",
      blocking: true,
    })
  }

  // ── Things only the owner can decide ────────────────────────────────────
  issues.push({
    area: "Tax",
    problem:
      "Export GST treatment decides how a sale outside India is taxed, and nothing can infer it. " +
      "Until it is set, international orders are refused at checkout.",
    action: "Set it in Admin → Pricing & tax, after confirming with your accountant whether you supply under a LUT.",
    blocking: false,
  })

  issues.push({
    area: "Currency",
    problem:
      "PayPal charges in " +
      env.PAYPAL_CURRENCY +
      ", converted from rupees. A rate marked external_unverified is refused for charging.",
    action: "Verify and publish the rate in Admin → Currencies, and confirm your PayPal account holds that currency.",
    blocking: false,
  })

  if (!env.APP_URL || env.APP_URL.includes("localhost")) {
    issues.push({
      area: "Application URL",
      problem: "APP_URL is unset or points at localhost, so payment return links and e-mail links would be wrong.",
      action: "Set APP_URL to the production origin.",
      blocking: true,
    })
  }

  return { ready: issues.every((issue) => !issue.blocking), issues }
}
