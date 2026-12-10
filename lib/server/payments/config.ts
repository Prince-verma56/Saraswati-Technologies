import "server-only"
import type { PaymentProviderId } from "@/lib/payments/types"
import { getEnv, livePaymentsEnabled } from "../env"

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

export function razorpayCredentials(): RazorpayCredentials | null {
  const env = getEnv()
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null
  return {
    keyId: env.RAZORPAY_KEY_ID,
    keySecret: env.RAZORPAY_KEY_SECRET,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? "",
  }
}

/** The currency PayPal is charged in. Never INR: an Indian merchant cannot settle it. */
export function paypalCurrency(): string {
  return getEnv().PAYPAL_CURRENCY
}

/** Which providers hold complete credentials. Safe to send to the browser. */
export function configuredProviders(): Partial<Record<PaymentProviderId, boolean>> {
  return {
    razorpay: razorpayCredentials() !== null,
    paypal: paypalCredentials() !== null,
    demo: true,
  }
}

export interface PaymentConfigStatus {
  mode: "demo" | "live"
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
    mode: livePaymentsEnabled() ? "live" : "demo",
    liveEnabled: livePaymentsEnabled(),
    paypalEnvironment: paypalEnvironment(),
    paypalConfigured: paypal !== null,
    paypalWebhookConfigured: Boolean(paypal?.webhookId),
    paypalCurrency: paypalCurrency(),
    razorpayConfigured: razorpay !== null,
    razorpayWebhookConfigured: Boolean(razorpay?.webhookSecret),
  }
}
