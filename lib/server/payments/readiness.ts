import "server-only"
import { and, eq } from "drizzle-orm"
import {
  deriveReadinessState,
  type PaymentReadinessReport,
  type ProviderReadiness,
  type ReadinessRequirement,
} from "@/lib/payments/readiness"
import { INDIA } from "@/lib/payments/eligibility"
import type { PaymentProviderId } from "@/lib/payments/types"
import { getDb } from "../db/client"
import { paymentEvents } from "../db/schema"
import { getAppUrl, getEnv, livePaymentsEnabled, paymentMode, usesRealGateway } from "../env"
import { readPublicCurrencyCatalogue } from "../services/currency-service"
import { readCommerceSettings } from "../services/settings-service"
import { paypalCurrency, paypalEnvironment } from "./config"
import { convertFromBase } from "./money"

/**
 * The one place that answers "can this gateway take a payment right now?".
 *
 * Everything that decides it lives here: credentials, the activation flags,
 * the public URL, the webhook, the exchange rate, the tax treatment and the
 * buyer's own country. The checkout, the admin panel and the server action
 * that starts a payment all read the same answer, so there is no way for the
 * page to offer something the server will refuse.
 *
 * ## What it returns, and what it cannot return
 *
 * Booleans, labels and instructions. The report is built from
 * `lib/payments/readiness`, whose types have nowhere to put a credential, so
 * handing the whole thing to the browser is safe by construction rather than
 * by remembering to strip fields.
 *
 * ## Why a webhook is treated as unproven until one arrives
 *
 * A webhook secret in the environment means somebody typed a secret. It does
 * not mean a webhook was registered, that the URL in it is right, or that the
 * gateway can reach it. The only thing that proves all three is a correctly
 * signed callback that actually arrived — so that is what is asked for, from
 * the event log, rather than inferred from configuration.
 */

/** A signed callback from this provider has actually arrived and verified. */
async function hasVerifiedWebhook(provider: PaymentProviderId): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: paymentEvents.id })
    .from(paymentEvents)
    .where(and(eq(paymentEvents.provider, provider), eq(paymentEvents.signatureVerified, true)))
    .limit(1)
  return Boolean(row)
}

/** Public, HTTPS, and not a laptop. A gateway cannot deliver to anything else. */
function publicAppUrl(): { ok: boolean; detail: string } {
  const url = getAppUrl()
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { ok: false, detail: "APP_URL is not a valid URL, so no webhook address can be formed." }
  }
  const local = ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(parsed.hostname)
  if (local) {
    return {
      ok: false,
      detail: "The site is running locally. A payment gateway cannot deliver a webhook to a laptop, so the application must be deployed to a public HTTPS address first.",
    }
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, detail: "Both gateways require an HTTPS address and refuse plain HTTP." }
  }
  return { ok: true, detail: `Webhooks will be delivered to ${parsed.origin}.` }
}

function activationRequirement(): ReadinessRequirement {
  const mode = paymentMode()
  const met = usesRealGateway()
  return {
    id: "activation",
    kind: "setup",
    label: "Live payments enabled",
    met,
    detail: met
      ? livePaymentsEnabled()
        ? "Live payments are on. Real money moves."
        : "Test mode: the gateway is contacted for real, with test credentials."
      : `The site is in ${mode} mode. Set PAYMENT_MODE=live and ENABLE_LIVE_PAYMENTS=true to take real payments, both of which are deliberately separate switches.`,
  }
}

async function razorpayReadiness(billingCountryCode: string): Promise<ProviderReadiness> {
  const env = getEnv()
  const eligible = billingCountryCode.trim().toUpperCase() === INDIA

  const hasCredentials = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)
  const isLiveKey = env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ?? false
  const keyMatchesMode = hasCredentials && isLiveKey === livePaymentsEnabled()

  const url = publicAppUrl()
  const requirements: ReadinessRequirement[] = [
    {
      id: "credentials",
      kind: "setup",
      label: "API credentials",
      met: hasCredentials && keyMatchesMode,
      detail: !hasCredentials
        ? "No key id or secret is configured."
        : !keyMatchesMode
          ? isLiveKey
            ? "A live key is configured while live payments are off. A live key charges real cards, so it is refused outside live mode."
            : "Live payments are on but the configured key is a test key, which would accept orders that never pay."
          : "Razorpay has accepted this key pair.",
    },
    {
      id: "webhook_secret",
      kind: "setup",
      label: "Webhook signing secret",
      met: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
      detail: env.RAZORPAY_WEBHOOK_SECRET
        ? "A signing secret is configured."
        : "Without it a callback cannot be verified, so a payment made after the customer closes the tab would never reach the order. Create the webhook in the Razorpay dashboard and set RAZORPAY_WEBHOOK_SECRET.",
    },
    { id: "public_url", kind: "setup", label: "Public webhook address", met: url.ok, detail: url.detail },
    activationRequirement(),
    {
      id: "webhook_verified",
      kind: "verification",
      label: "Webhook delivering",
      met: await hasVerifiedWebhook("razorpay"),
      detail:
        "No correctly signed callback has arrived yet. A secret in the environment does not prove the webhook was registered or that Razorpay can reach it — only a delivered event does.",
    },
  ]

  return {
    id: "razorpay",
    eligible,
    ineligibleNote: eligible
      ? undefined
      : "Razorpay settles Indian rupee payments. Use PayPal for an international card.",
    requirements,
    state: deriveReadinessState({ eligible, requirements }),
  }
}

async function paypalReadiness(billingCountryCode: string): Promise<ProviderReadiness> {
  const env = getEnv()
  const country = billingCountryCode.trim().toUpperCase()
  // An India-based PayPal merchant may only receive cross-border payments, so
  // a domestic Indian sale is not a configuration problem — it is impossible.
  const eligible = country !== INDIA

  const live = paypalEnvironment() === "live"
  const clientId = live ? env.PAYPAL_LIVE_CLIENT_ID : env.PAYPAL_SANDBOX_CLIENT_ID
  const clientSecret = live ? env.PAYPAL_LIVE_CLIENT_SECRET : env.PAYPAL_SANDBOX_CLIENT_SECRET
  const webhookId = live ? env.PAYPAL_LIVE_WEBHOOK_ID : env.PAYPAL_SANDBOX_WEBHOOK_ID
  const webhookVariable = live ? "PAYPAL_LIVE_WEBHOOK_ID" : "PAYPAL_SANDBOX_WEBHOOK_ID"

  const [catalogue, commerce] = await Promise.all([readPublicCurrencyCatalogue(), readCommerceSettings()])
  const currency = paypalCurrency()
  // Asked of the same function that would do it at checkout, with the same
  // refusal to charge at a rate nobody verified.
  const conversion = convertFromBase(1000, currency, catalogue)
  const exportConfigured = commerce.exportTaxTreatment !== "unconfigured"

  const url = publicAppUrl()
  const requirements: ReadinessRequirement[] = [
    {
      id: "credentials",
      kind: "setup",
      label: "API credentials",
      met: Boolean(clientId && clientSecret),
      detail:
        clientId && clientSecret
          ? `PayPal has issued an access token for the ${live ? "live" : "sandbox"} application.`
          : `No ${live ? "live" : "sandbox"} client id or secret is configured.`,
    },
    {
      id: "webhook_id",
      kind: "setup",
      label: "Webhook ID",
      met: Boolean(webhookId),
      detail: webhookId
        ? "A webhook id is configured."
        : `PayPal verifies a callback by checking it against a registered webhook. Without the id, every callback is treated as unverified and ignored. Register the webhook and set ${webhookVariable}.`,
    },
    { id: "public_url", kind: "setup", label: "Public webhook address", met: url.ok, detail: url.detail },
    activationRequirement(),
    {
      id: "currency",
      kind: "setup",
      label: `Verified ${currency} rate`,
      met: conversion.ok,
      detail: conversion.ok
        ? `Rupee totals convert to ${currency} at a rate an owner has verified.`
        : conversion.message,
    },
    {
      id: "tax",
      kind: "setup",
      label: "Export GST treatment",
      met: exportConfigured,
      detail: exportConfigured
        ? "A treatment for sales outside India is configured."
        : "Whether a sale outside India is zero-rated under a LUT is an accounting fact nothing can infer. Until it is set in Admin → Pricing & tax, international orders are refused rather than taxed on a guess.",
    },
    {
      id: "webhook_verified",
      kind: "verification",
      label: "Webhook delivering",
      met: await hasVerifiedWebhook("paypal"),
      detail:
        "No callback has arrived and verified against PayPal yet. A webhook id in the environment does not prove the webhook was registered or that PayPal can reach it — only a delivered event does.",
    },
  ]

  return {
    id: "paypal",
    eligible,
    ineligibleNote: eligible
      ? undefined
      : "PayPal cannot be used for payments within India. Pay by UPI, card or net banking instead.",
    requirements,
    state: deriveReadinessState({ eligible, requirements }),
  }
}

/**
 * The readiness of every gateway a customer could be shown, for one billing
 * country. Safe to send to the browser in full.
 */
export async function paymentReadiness(billingCountryCode: string): Promise<PaymentReadinessReport> {
  const [razorpay, paypal] = await Promise.all([
    razorpayReadiness(billingCountryCode),
    paypalReadiness(billingCountryCode),
  ])
  return { providers: [razorpay, paypal], mode: paymentMode() }
}

/**
 * Whether this provider may actually be handed an order, decided on the
 * server. The checkout calls this before it contacts anybody.
 */
export async function assertProviderReady(
  provider: PaymentProviderId,
  billingCountryCode: string
): Promise<ProviderReadiness> {
  const report = await paymentReadiness(billingCountryCode)
  const found = report.providers.find((entry) => entry.id === provider)
  if (!found) {
    throw new Error("That payment method is not offered.")
  }
  return found
}

/**
 * Readiness as an owner needs to see it: each gateway judged against a buyer
 * it could actually serve.
 *
 * The customer-facing report answers "can this buyer pay with this?", so for
 * an Indian address PayPal is simply unavailable and its configuration is
 * never examined. An owner needs the opposite view — whether each gateway is
 * configured at all — so each is asked about a country it is eligible for.
 */
export async function paymentReadinessForAdmin(): Promise<ProviderReadiness[]> {
  const [domestic, international] = await Promise.all([paymentReadiness("IN"), paymentReadiness("US")])
  const razorpay = domestic.providers.find((entry) => entry.id === "razorpay")
  const paypal = international.providers.find((entry) => entry.id === "paypal")
  return [razorpay, paypal].filter((entry): entry is ProviderReadiness => entry !== undefined)
}
