import "server-only"
import type { PaymentProviderId } from "@/lib/payments/types"

/**
 * One interface, two gateways, one order lifecycle.
 *
 * Razorpay and PayPal disagree about almost everything — vocabulary, money
 * format, how a payment is proven — so the differences are absorbed here and
 * the order service sees a single shape. That is what keeps the state machine
 * in one place instead of growing a second, subtly different copy per gateway.
 *
 * ## The rule every implementation obeys
 *
 * **Approval is not payment.** A provider telling us the customer approved is
 * not money received: PayPal's `CHECKOUT.ORDER.APPROVED` precedes capture, and
 * a capture can still be declined, pend, or be reversed. Only `captured` means
 * paid, and only a capture the *server* performed or a signed webhook may
 * produce it. Nothing a browser says advances an order.
 */

export interface OrderForPayment {
  id: string
  orderNumber: string
  /** The figure of record, in whole rupees. */
  totalAmount: number
  /** What the provider is charged, in its currency's minor unit. */
  paymentCurrency: string
  paymentAmountMinor: number
  customerName: string
  customerEmail: string
}

/** What the browser needs to start a flow. Never a secret; always public ids. */
export interface PaymentIntent {
  provider: PaymentProviderId
  /** The provider's own order id, stored before the browser is told anything. */
  providerOrderId: string
  currency: string
  amountMinor: number
  /**
   * Public values the client SDK needs — a publishable key id, a PayPal order
   * id. Typed as a plain record so a provider can add what it needs, and
   * reviewed on sight: anything secret in here would ship to the browser.
   */
  clientConfig: Record<string, string | number>
}

export type CaptureOutcome = "captured" | "pending" | "failed" | "cancelled"

export interface CaptureResult {
  outcome: CaptureOutcome
  providerPaymentId?: string
  /** "upi", "card", "paypal" — whatever the provider calls it. */
  method?: string
  /** Minor units actually taken, where the provider states it. */
  amountMinor?: number
  currency?: string
  errorCode?: string
  errorDescription?: string
  /** Stored verbatim on the payment event, for a later dispute. */
  raw: Record<string, unknown>
}

export type WebhookOutcome = "captured" | "failed" | "refunded" | "pending" | "ignored"

export interface WebhookResult {
  /** False when the signature did not verify. Such an event is stored, never acted on. */
  verified: boolean
  /** The provider's event id. Unique-indexed, which is what makes replay a no-op. */
  eventId: string
  event: string
  outcome: WebhookOutcome
  providerOrderId?: string
  providerPaymentId?: string
  amountMinor?: number
  currency?: string
  method?: string
  errorCode?: string
  errorDescription?: string
  payload: Record<string, unknown>
}

export interface PaymentProvider {
  id: PaymentProviderId
  /** False when credentials are missing; the provider is then never offered. */
  isConfigured(): boolean
  /**
   * Creates the provider-side order. Called only after our own order row
   * exists, so a provider order can never be the only record of an intent.
   */
  createIntent(order: OrderForPayment, options: { returnUrl: string; cancelUrl: string }): Promise<PaymentIntent>
  /**
   * Takes the money. Server-side, always — a browser may ask for this to
   * happen, but never performs or asserts it.
   */
  capture(input: {
    order: OrderForPayment
    providerOrderId: string
    /** Razorpay's checkout handback; absent for PayPal. */
    providerPaymentId?: string
    signature?: string
  }): Promise<CaptureResult>
  /**
   * Verifies and interprets a callback. `rawBody` is the exact bytes received:
   * both providers sign the raw payload, so a re-serialised object will not
   * verify.
   */
  verifyWebhook(input: { rawBody: string; headers: Record<string, string> }): Promise<WebhookResult>
}

/** A provider refusing something for a reason worth showing a person. */
export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly code: string = "provider_error",
    readonly retryable = false
  ) {
    super(message)
    this.name = "PaymentProviderError"
  }
}
