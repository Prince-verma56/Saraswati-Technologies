import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { razorpayCredentials } from "./config"
import { PaymentProviderError, type CaptureResult, type OrderForPayment, type PaymentIntent, type PaymentProvider, type WebhookResult } from "./provider"

/**
 * Razorpay, for domestic Indian payments in rupees.
 *
 * ## Two signatures, two different things
 *
 * Razorpay signs twice, and conflating them is the classic way to be defrauded:
 *
 *  - **The checkout handback** is signed `HMAC(order_id|payment_id, keySecret)`.
 *    It proves the browser's values came from Razorpay, and nothing more.
 *  - **The webhook** is signed `HMAC(rawBody, webhookSecret)` — a *different*
 *    secret over the exact bytes received.
 *
 * A valid handback still does not prove money moved, so after verifying it this
 * provider asks Razorpay what the payment's status actually is. The browser is
 * treated as a courier, never as a source of truth.
 *
 * Amounts are paise throughout, which is Razorpay's own unit. The conversion
 * from rupees happens once, before this file is reached.
 */

const API = "https://api.razorpay.com/v1"
const TIMEOUT_MS = 20_000

function authHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`
}

/** Constant-time comparison: a fast reject leaks the signature a byte at a time. */
function signatureMatches(expected: string, received: string): boolean {
  const a = Buffer.from(expected, "utf8")
  const b = Buffer.from(received, "utf8")
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

async function call<T>(path: string, init: RequestInit & { keyId: string; keySecret: string }): Promise<T> {
  const { keyId, keySecret, ...rest } = init
  let response: Response
  try {
    response = await fetch(`${API}${path}`, {
      ...rest,
      headers: {
        ...rest.headers,
        Authorization: authHeader(keyId, keySecret),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    // A network failure is retryable; a refusal by Razorpay generally is not.
    throw new PaymentProviderError(
      error instanceof Error && error.name === "TimeoutError"
        ? "Razorpay did not respond in time."
        : "Could not reach Razorpay.",
      "network",
      true
    )
  }

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) {
    const detail = (body.error as { description?: string; code?: string } | undefined) ?? {}
    // The status and Razorpay's own description are safe to surface; the
    // request body is not echoed, because it carries customer detail.
    throw new PaymentProviderError(
      detail.description ?? `Razorpay responded ${response.status}.`,
      detail.code ?? `http_${response.status}`,
      response.status >= 500
    )
  }
  return body as T
}

export class RazorpayProvider implements PaymentProvider {
  readonly id = "razorpay" as const

  isConfigured(): boolean {
    return razorpayCredentials() !== null
  }

  private credentials() {
    const credentials = razorpayCredentials()
    if (!credentials) throw new PaymentProviderError("Razorpay is not configured.", "not_configured")
    return credentials
  }

  async createIntent(order: OrderForPayment): Promise<PaymentIntent> {
    const { keyId, keySecret } = this.credentials()
    if (order.paymentCurrency !== "INR") {
      throw new PaymentProviderError("Razorpay is used for rupee payments only.", "currency_unsupported")
    }

    const created = await call<{ id: string; amount: number; currency: string }>("/orders", {
      method: "POST",
      keyId,
      keySecret,
      body: JSON.stringify({
        amount: order.paymentAmountMinor,
        currency: order.paymentCurrency,
        // Our own order number, so a Razorpay dashboard row can be traced back.
        receipt: order.orderNumber,
        notes: { order_number: order.orderNumber, order_id: order.id },
      }),
    })

    return {
      provider: "razorpay",
      providerOrderId: created.id,
      currency: created.currency,
      amountMinor: created.amount,
      // The key id is publishable by design; the secret never leaves this file.
      clientConfig: { keyId, orderId: created.id, amount: created.amount, currency: created.currency },
    }
  }

  async capture(input: {
    order: OrderForPayment
    providerOrderId: string
    providerPaymentId?: string
    signature?: string
  }): Promise<CaptureResult> {
    const { keyId, keySecret } = this.credentials()
    if (!input.providerPaymentId || !input.signature) {
      throw new PaymentProviderError("The payment handback is incomplete.", "invalid_handback")
    }

    const expected = createHmac("sha256", keySecret)
      .update(`${input.providerOrderId}|${input.providerPaymentId}`)
      .digest("hex")

    if (!signatureMatches(expected, input.signature)) {
      return {
        outcome: "failed",
        errorCode: "signature_mismatch",
        errorDescription: "The payment confirmation did not verify.",
        raw: { providerOrderId: input.providerOrderId, verified: false },
      }
    }

    // Verified only means these ids came from Razorpay. Ask what actually
    // happened to the payment rather than assuming the happy path.
    const payment = await call<{
      id: string
      status: string
      amount: number
      currency: string
      method?: string
      error_code?: string
      error_description?: string
      order_id?: string
    }>(`/payments/${encodeURIComponent(input.providerPaymentId)}`, { method: "GET", keyId, keySecret })

    // A signature can be valid for a payment that belongs to a different
    // order only if that order's id was used to build it, but check anyway:
    // the cost is one comparison and the failure mode is crediting the wrong
    // order.
    if (payment.order_id && payment.order_id !== input.providerOrderId) {
      return {
        outcome: "failed",
        errorCode: "order_mismatch",
        errorDescription: "The payment belongs to a different order.",
        raw: { ...payment },
      }
    }

    if (payment.amount !== input.order.paymentAmountMinor) {
      return {
        outcome: "failed",
        errorCode: "amount_mismatch",
        errorDescription: "The amount paid does not match the amount due.",
        raw: { ...payment },
      }
    }

    const outcome =
      payment.status === "captured"
        ? "captured"
        : payment.status === "authorized" || payment.status === "created"
          ? "pending"
          : "failed"

    return {
      outcome,
      providerPaymentId: payment.id,
      method: payment.method,
      amountMinor: payment.amount,
      currency: payment.currency,
      errorCode: payment.error_code,
      errorDescription: payment.error_description,
      raw: { ...payment },
    }
  }

  async verifyWebhook(input: { rawBody: string; headers: Record<string, string> }): Promise<WebhookResult> {
    const { webhookSecret } = this.credentials()
    const received = input.headers["x-razorpay-signature"] ?? ""
    const eventId = input.headers["x-razorpay-event-id"] ?? ""

    const payload = safeParse(input.rawBody)
    const event = typeof payload.event === "string" ? payload.event : "unknown"

    if (!webhookSecret) {
      // Without the secret nothing can be verified, so nothing may be trusted.
      return { verified: false, eventId: eventId || `razorpay-unsigned-${Date.now()}`, event, outcome: "ignored", payload }
    }

    const expected = createHmac("sha256", webhookSecret).update(input.rawBody).digest("hex")
    const verified = Boolean(received) && signatureMatches(expected, received)
    if (!verified) {
      return { verified: false, eventId: eventId || `razorpay-bad-${Date.now()}`, event, outcome: "ignored", payload }
    }

    const { entity, paymentId } = extractPaymentEntity(payload)
    const outcome =
      event === "payment.captured"
        ? "captured"
        : event === "payment.failed"
          ? "failed"
          : // Only a refund that actually went through. `refund.created` is a
            // request and `refund.failed` is the opposite of one, and treating
            // either as settled would mark an order refunded while the money
            // is still with us.
            event === "refund.processed"
            ? "refunded"
            : event === "payment.authorized"
              ? "pending"
              : "ignored"

    return {
      verified: true,
      // Razorpay sends an event id header; fall back to the payment id so a
      // replay is still caught by the unique index.
      eventId: eventId || `razorpay:${event}:${entity?.id ?? "unknown"}`,
      event,
      outcome,
      providerOrderId: entity?.order_id,
      // For a refund this is the refunded payment, which is what the lookup
      // needs; the refund's own id is kept in the stored payload.
      providerPaymentId: paymentId,
      amountMinor: entity?.amount,
      currency: entity?.currency,
      method: entity?.method,
      errorCode: entity?.error_code,
      errorDescription: entity?.error_description,
      payload,
    }
  }
}

interface RazorpayPaymentEntity {
  id?: string
  order_id?: string
  /** Only a refund entity carries this: the payment the refund is against. */
  payment_id?: string
  amount?: number
  currency?: string
  method?: string
  error_code?: string
  error_description?: string
}

function safeParse(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * The entity the event is about, and the payment id it belongs to.
 *
 * These differ for a refund. A refund entity's own `id` is the refund's, and
 * it carries no `order_id` at all, only `payment_id`. Reading `id` for both
 * would hand the lookup a refund id that matches no payment row, so every
 * refund callback would be stored and then dropped as an unknown order, and
 * a refund made in Razorpay's dashboard would never reach the order here.
 */
function extractPaymentEntity(payload: Record<string, unknown>): {
  entity?: RazorpayPaymentEntity
  paymentId?: string
} {
  const container = payload.payload as Record<string, unknown> | undefined
  const payment = container?.payment as Record<string, unknown> | undefined
  const refund = container?.refund as Record<string, unknown> | undefined
  const refundEntity = refund?.entity as RazorpayPaymentEntity | undefined
  const paymentEntity = payment?.entity as RazorpayPaymentEntity | undefined
  const entity = paymentEntity ?? refundEntity
  if (!entity) return {}
  // A refund names its payment; a payment is its own.
  const paymentId = refundEntity && !paymentEntity ? refundEntity.payment_id : entity.id
  return { entity, paymentId }
}
