import "server-only"
import { randomUUID } from "node:crypto"
import { fromMinorUnits, toMinorUnits } from "./money"
import { paypalApiBase, paypalCredentials, paypalEnvironment } from "./config"
import { PaymentProviderError, type CaptureResult, type OrderForPayment, type PaymentIntent, type PaymentProvider, type WebhookResult } from "./provider"

/**
 * PayPal Orders v2, for international payments.
 *
 * ## Approval is not payment
 *
 * PayPal's flow has a gap that costs people money. The customer approves,
 * PayPal fires `CHECKOUT.ORDER.APPROVED`, and the browser returns looking
 * successful — but nothing has been taken. Capture is a separate call that can
 * decline, pend, or be reversed later.
 *
 * So: `APPROVED` is recorded and otherwise ignored. An order becomes paid on a
 * `COMPLETED` capture performed by this server, or on a verified
 * `PAYMENT.CAPTURE.COMPLETED` webhook, and on nothing else.
 *
 * ## Why capture is idempotent
 *
 * The browser's return and the webhook race, and either may be retried. Every
 * capture carries a `PayPal-Request-Id` derived from our own order id, so a
 * second attempt returns the first result instead of taking the money twice.
 *
 * ## The currency
 *
 * An India-based merchant cannot settle INR through PayPal, so the charge is
 * in `PAYPAL_CURRENCY`, converted at a published, owner-verified rate. The
 * rupee total remains the figure of record on the order and the invoice.
 */

const TIMEOUT_MS = 20_000

interface TokenCache {
  token: string
  expiresAt: number
  environment: string
}

let cachedToken: TokenCache | null = null

/**
 * An OAuth 2.0 client-credentials token, cached until shortly before expiry.
 *
 * Cached per environment: a sandbox token must never be used against live, so
 * switching environments discards it rather than reusing it.
 */
async function accessToken(): Promise<string> {
  const credentials = paypalCredentials()
  if (!credentials) throw new PaymentProviderError("PayPal is not configured.", "not_configured")
  const environment = paypalEnvironment()

  if (cachedToken && cachedToken.environment === environment && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token
  }

  const basic = Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString("base64")
  let response: Response
  try {
    response = await fetch(`${paypalApiBase()}/v1/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new PaymentProviderError("Could not reach PayPal.", "network", true)
  }

  if (!response.ok) {
    // Never echo the response: a failed token call can repeat the client id.
    throw new PaymentProviderError(`PayPal rejected the credentials (${response.status}).`, "auth_failed")
  }

  const body = (await response.json()) as { access_token: string; expires_in: number }
  cachedToken = {
    token: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
    environment,
  }
  return body.access_token
}

async function call<T>(path: string, init: RequestInit & { requestId?: string } = {}): Promise<T> {
  const token = await accessToken()
  const { requestId, ...rest } = init
  let response: Response
  try {
    response = await fetch(`${paypalApiBase()}${path}`, {
      ...rest,
      headers: {
        ...rest.headers,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        // Makes a retried capture return the first result rather than charging twice.
        ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    throw new PaymentProviderError(
      error instanceof Error && error.name === "TimeoutError" ? "PayPal did not respond in time." : "Could not reach PayPal.",
      "network",
      true
    )
  }

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) {
    const name = typeof body.name === "string" ? body.name : `http_${response.status}`
    const message = typeof body.message === "string" ? body.message : `PayPal responded ${response.status}.`
    throw new PaymentProviderError(message, name, response.status >= 500)
  }
  return body as T
}

interface PayPalOrder {
  id: string
  status: string
  purchase_units?: {
    amount?: { currency_code?: string; value?: string }
    payments?: {
      captures?: {
        id: string
        status: string
        amount?: { currency_code?: string; value?: string }
      }[]
    }
  }[]
}

export class PayPalProvider implements PaymentProvider {
  readonly id = "paypal" as const

  isConfigured(): boolean {
    return paypalCredentials() !== null
  }

  async createIntent(order: OrderForPayment, options: { returnUrl: string; cancelUrl: string }): Promise<PaymentIntent> {
    const credentials = paypalCredentials()
    if (!credentials) throw new PaymentProviderError("PayPal is not configured.", "not_configured")

    const created = await call<PayPalOrder>("/v2/checkout/orders", {
      method: "POST",
      // One PayPal order per order of ours, however many times this is called.
      requestId: `order-${order.id}`,
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: order.orderNumber,
            // Carries our order id back on every webhook about this payment.
            custom_id: order.id,
            invoice_id: order.orderNumber,
            description: `Saraswati Technologies order ${order.orderNumber}`,
            amount: {
              currency_code: order.paymentCurrency,
              value: fromMinorUnits(order.paymentAmountMinor, order.paymentCurrency),
            },
          },
        ],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: "Saraswati Technologies",
              user_action: "PAY_NOW",
              return_url: options.returnUrl,
              cancel_url: options.cancelUrl,
            },
          },
        },
      }),
    })

    return {
      provider: "paypal",
      providerOrderId: created.id,
      currency: order.paymentCurrency,
      amountMinor: order.paymentAmountMinor,
      // The client id is publishable; it is what the JS SDK is loaded with.
      clientConfig: {
        clientId: credentials.clientId,
        paypalOrderId: created.id,
        currency: order.paymentCurrency,
        environment: paypalEnvironment(),
      },
    }
  }

  async capture(input: { order: OrderForPayment; providerOrderId: string }): Promise<CaptureResult> {
    let captured: PayPalOrder
    try {
      captured = await call<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(input.providerOrderId)}/capture`, {
        method: "POST",
        requestId: `capture-${input.order.id}`,
        body: "{}",
      })
    } catch (error) {
      if (error instanceof PaymentProviderError) {
        // ORDER_ALREADY_CAPTURED is not a failure: the webhook or an earlier
        // retry got there first. Read the order rather than refusing.
        if (error.code === "UNPROCESSABLE_ENTITY" || error.code === "ORDER_ALREADY_CAPTURED") {
          captured = await call<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(input.providerOrderId)}`, {
            method: "GET",
          })
        } else {
          return {
            outcome: error.retryable ? "pending" : "failed",
            errorCode: error.code,
            errorDescription: error.message,
            raw: { providerOrderId: input.providerOrderId },
          }
        }
      } else {
        throw error
      }
    }

    const capture = captured.purchase_units?.[0]?.payments?.captures?.[0]
    const currency = capture?.amount?.currency_code ?? input.order.paymentCurrency
    const amountMinor = capture?.amount?.value ? toMinorUnits(Number(capture.amount.value), currency) : undefined

    // The amount PayPal took must be the amount we asked for. A mismatch is
    // not rounded away or accepted: it is a failure somebody must look at.
    if (amountMinor !== undefined && amountMinor !== input.order.paymentAmountMinor) {
      return {
        outcome: "failed",
        providerPaymentId: capture?.id,
        errorCode: "amount_mismatch",
        errorDescription: "The amount captured does not match the amount due.",
        amountMinor,
        currency,
        raw: { ...captured },
      }
    }

    const outcome =
      capture?.status === "COMPLETED"
        ? "captured"
        : capture?.status === "PENDING" || captured.status === "PENDING_APPROVAL"
          ? "pending"
          : captured.status === "COMPLETED"
            ? "captured"
            : captured.status === "VOIDED"
              ? "cancelled"
              : "failed"

    return {
      outcome,
      providerPaymentId: capture?.id,
      method: "paypal",
      amountMinor,
      currency,
      errorDescription: outcome === "failed" ? `PayPal reported "${capture?.status ?? captured.status}".` : undefined,
      raw: { ...captured },
    }
  }

  /**
   * Verifies a webhook with PayPal itself.
   *
   * PayPal does not give a shared secret to HMAC against: the signature is
   * checked by posting the transmission headers and the raw event back to
   * PayPal, which answers SUCCESS or FAILURE. That makes verification a
   * network call, so a failure to reach PayPal must mean "not verified" —
   * never "assume it is fine".
   */
  async verifyWebhook(input: { rawBody: string; headers: Record<string, string> }): Promise<WebhookResult> {
    const credentials = paypalCredentials()
    const payload = safeParse(input.rawBody)
    const event = typeof payload.event_type === "string" ? payload.event_type : "unknown"
    const eventId = typeof payload.id === "string" ? payload.id : `paypal-unknown-${Date.now()}`
    const unverified: WebhookResult = { verified: false, eventId, event, outcome: "ignored", payload }

    if (!credentials?.webhookId) return unverified

    let verified = false
    try {
      const result = await call<{ verification_status: string }>("/v1/notifications/verify-webhook-signature", {
        method: "POST",
        body: JSON.stringify({
          transmission_id: input.headers["paypal-transmission-id"],
          transmission_time: input.headers["paypal-transmission-time"],
          cert_url: input.headers["paypal-cert-url"],
          auth_algo: input.headers["paypal-auth-algo"],
          transmission_sig: input.headers["paypal-transmission-sig"],
          webhook_id: credentials.webhookId,
          webhook_event: payload,
        }),
      })
      verified = result.verification_status === "SUCCESS"
    } catch {
      return unverified
    }

    if (!verified) return unverified

    const resource = (payload.resource ?? {}) as {
      id?: string
      status?: string
      custom_id?: string
      supplementary_data?: { related_ids?: { order_id?: string } }
      amount?: { currency_code?: string; value?: string }
      links?: Array<{ rel?: string; href?: string }>
    }
    const currency = resource.amount?.currency_code
    const amountMinor =
      resource.amount?.value && currency ? toMinorUnits(Number(resource.amount.value), currency) : undefined

    const isRefund = event === "PAYMENT.CAPTURE.REFUNDED" || event === "PAYMENT.CAPTURE.REVERSED"

    const outcome: WebhookResult["outcome"] =
      event === "PAYMENT.CAPTURE.COMPLETED"
        ? "captured"
        : event === "PAYMENT.CAPTURE.DENIED" || event === "PAYMENT.CAPTURE.DECLINED"
          ? "failed"
          : event === "PAYMENT.CAPTURE.REFUNDED" || event === "PAYMENT.CAPTURE.REVERSED"
            ? "refunded"
            : event === "PAYMENT.CAPTURE.PENDING"
              ? "pending"
              : // CHECKOUT.ORDER.APPROVED lands here on purpose: approval is
                // recorded, and it never advances an order.
                "ignored"

    return {
      verified: true,
      eventId,
      event,
      outcome,
      providerOrderId: resource.supplementary_data?.related_ids?.order_id,
      // A refund's own id matches no payment we hold. PayPal links a refund
      // back to the capture it reverses under rel "up", and that capture id is
      // what was recorded when the money arrived.
      providerPaymentId: isRefund ? parentCaptureId(resource.links) : resource.id,
      amountMinor,
      currency,
      method: "paypal",
      payload,
    }
  }
}

/**
 * The capture a refund reverses, read from PayPal's own `up` link.
 *
 * Returns undefined rather than a guess when the link is missing: an unmatched
 * refund is stored and reported as such, which is recoverable. A wrong match
 * would reverse somebody else's order.
 */
function parentCaptureId(links: Array<{ rel?: string; href?: string }> | undefined): string | undefined {
  const up = links?.find((link) => link.rel === "up")?.href
  if (!up) return undefined
  const match = /\/v2\/payments\/captures\/([A-Za-z0-9_-]+)/.exec(up)
  return match?.[1]
}

function safeParse(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Used by the order service to label a PayPal request id in logs. */
export function paypalRequestId(prefix: string): string {
  return `${prefix}-${randomUUID()}`
}
