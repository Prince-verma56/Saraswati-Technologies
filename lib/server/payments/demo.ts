import "server-only"
import { randomUUID } from "node:crypto"
import type { PaymentProvider, PaymentIntent, CaptureResult, WebhookResult, OrderForPayment } from "./provider"

/**
 * The rehearsal gateway.
 *
 * It exists so the whole journey — order, payment, capture, invoice, e-mail —
 * can be exercised end to end without a credential, a network call or a rupee.
 * That matters more than it sounds: the paths most likely to be wrong are the
 * ones *after* a successful capture, and those are the hardest to reach when
 * every test needs a live gateway.
 *
 * ## What makes it safe
 *
 *  - **No network. At all.** There is no `fetch` in this file, so a demo run
 *    cannot reach Razorpay or PayPal even if it is misconfigured to try.
 *  - **Identifiers say what they are.** Every id it mints begins `demo_`, so a
 *    simulated payment reference is never mistaken for a real one in a
 *    database, a log, an invoice or a support conversation.
 *  - **It is only reachable in demo mode.** The registry will not hand this
 *    provider out once live payments are enabled, and the payment it records
 *    is stamped `simulated`, which no document treats as money received.
 *
 * It simulates success. Failure, cancellation and pending paths are exercised
 * by asking for them explicitly (see `simulateOutcome`), not by chance: a test
 * suite that fails intermittently teaches people to re-run it.
 */

/** Chosen by the caller in a test; never by a request from a browser. */
export type SimulatedOutcome = "captured" | "failed" | "cancelled" | "pending"

function demoId(prefix: string): string {
  return `demo_${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`
}

export class DemoPaymentProvider implements PaymentProvider {
  readonly id = "demo" as const

  constructor(private readonly outcome: SimulatedOutcome = "captured") {}

  isConfigured(): boolean {
    return true
  }

  async createIntent(order: OrderForPayment): Promise<PaymentIntent> {
    return {
      provider: "demo",
      providerOrderId: demoId("order"),
      currency: order.paymentCurrency,
      amountMinor: order.paymentAmountMinor,
      clientConfig: {
        // The browser renders a clearly-labelled simulation panel from this.
        simulated: "true",
        orderNumber: order.orderNumber,
      },
    }
  }

  async capture(input: { order: OrderForPayment; providerOrderId: string }): Promise<CaptureResult> {
    const base = {
      raw: {
        simulated: true,
        providerOrderId: input.providerOrderId,
        orderNumber: input.order.orderNumber,
        note: "Simulated payment. No provider was contacted and no money moved.",
      },
      currency: input.order.paymentCurrency,
      amountMinor: input.order.paymentAmountMinor,
    }

    switch (this.outcome) {
      case "failed":
        return {
          ...base,
          outcome: "failed",
          errorCode: "demo_declined",
          errorDescription: "Simulated decline. This is a rehearsal, not a real refusal by a bank.",
        }
      case "cancelled":
        return { ...base, outcome: "cancelled", errorDescription: "Simulated cancellation by the customer." }
      case "pending":
        return { ...base, outcome: "pending", providerPaymentId: demoId("pay") }
      default:
        return { ...base, outcome: "captured", providerPaymentId: demoId("pay"), method: "simulated" }
    }
  }

  /**
   * Demo mode has no webhooks: nothing external can call us, because nothing
   * external knows the order exists. Returning `verified: false` means a
   * stray callback is recorded and ignored rather than acted on.
   */
  async verifyWebhook(): Promise<WebhookResult> {
    return {
      verified: false,
      eventId: demoId("evt"),
      event: "demo.ignored",
      outcome: "ignored",
      payload: { note: "Demo mode does not accept webhooks." },
    }
  }
}
