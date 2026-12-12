import "server-only"
import { and, eq } from "drizzle-orm"
import type { PaymentProviderId } from "@/lib/payments/types"
import { recordAudit } from "../audit"
import { recordServerEvent } from "../analytics/ingest"
import { getDb } from "../db/client"
import { orderEvents, orders, paymentEvents, payments } from "../db/schema"
import { usesRealGateway } from "../env"
import { ActionError } from "../errors"
import { paymentProviderFor, resolveProviderForOrder, PaymentProviderError } from "../payments"
import type { CaptureResult, WebhookResult } from "../payments/provider"
import type { SimulatedOutcome } from "../payments/demo"
import { appUrl } from "./order-service"
import { notifyOrderPaid, notifyOrderPlaced, notifyPaymentFailed, notifyZeroValueOrder } from "./order-notifications"
import { issueInvoiceForOrder, recordInvoicePayment } from "./invoice-service"

/**
 * The payment state machine.
 *
 * ## One place decides that money arrived
 *
 * `applyCapture` is the only function that can move an order to `paid`, and it
 * only does so for a `captured` outcome. The browser return and the webhook
 * both funnel into it, so the two cannot disagree, and neither can be
 * persuaded to skip a step. Approval, redirect, a "success" page — none of
 * them reach this function.
 *
 * ## Everything here runs twice
 *
 * The customer's browser comes back while the provider's webhook is already in
 * flight; both retry. So every step is written to survive being repeated: the
 * payment event id is unique-indexed, fulfilment keys off the order's state
 * rather than the caller's, the invoice has a unique index per order, and each
 * e-mail carries a dedupe key. A duplicate is a no-op, not a second charge, a
 * second invoice number or a second e-mail.
 */

type OrderRow = typeof orders.$inferSelect

async function loadOrder(orderId: string): Promise<OrderRow> {
  const [order] = await getDb().select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!order) throw new ActionError("not_found", "That order does not exist.")
  return order
}

function forProvider(order: OrderRow) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    totalAmount: order.totalAmount,
    paymentCurrency: order.paymentCurrency,
    paymentAmountMinor: order.paymentAmountMinor,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
  }
}

export interface StartedPayment {
  provider: PaymentProviderId
  providerOrderId: string
  currency: string
  amountMinor: number
  /** Public values for the client SDK. Never a secret. */
  clientConfig: Record<string, string | number>
}

/**
 * Creates the payment intent with the gateway and records it.
 *
 * Idempotent per order: an existing, still-open attempt is returned rather
 * than a second provider order being created, so a customer who reloads the
 * payment page does not leave a trail of abandoned orders in the dashboard.
 */
export async function startPayment(orderId: string): Promise<StartedPayment> {
  const order = await loadOrder(orderId)
  if (order.status === "paid" || order.status === "completed") {
    throw new ActionError("invalid", "This order has already been paid.")
  }
  if (order.status === "cancelled" || order.status === "refunded") {
    throw new ActionError("invalid", "This order is closed.")
  }

  const providerId = (order.paymentProvider || "demo") as PaymentProviderId
  const db = getDb()

  const [open] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.status, "created")))
    .limit(1)

  if (open?.providerOrderId) {
    const provider = resolveProviderForOrder(providerId, order)
    return {
      provider: provider.id,
      providerOrderId: open.providerOrderId,
      currency: open.currency,
      amountMinor: open.amount,
      // Re-derived rather than stored: a key id or client id is configuration,
      // and storing it would let a rotated credential go stale in a row.
      clientConfig: await rebuildClientConfig(provider.id, open.providerOrderId, order),
    }
  }

  const provider = resolveProviderForOrder(providerId, order)
  const intent = await provider.createIntent(forProvider(order), {
    returnUrl: `${appUrl()}/orders/${order.accessToken}?return=1`,
    cancelUrl: `${appUrl()}/orders/${order.accessToken}?cancelled=1`,
  })

  await db.insert(payments).values({
    orderId: order.id,
    mode: order.mode,
    provider: provider.id,
    status: "created",
    providerOrderId: intent.providerOrderId,
    amount: intent.amountMinor,
    currency: intent.currency,
  })

  await db.update(orders).set({ status: "payment_processing", updatedAt: new Date() }).where(eq(orders.id, order.id))

  // The funnel's "payment initiated" stage. Server-recorded like the capture
  // itself, so the two stages either side of the gateway are measured by the
  // same authority rather than by the page.
  await recordServerEvent({
    type: "payment_initiated",
    eventId: `order-initiated:${order.id}`,
    path: "/checkout",
    targetId: order.orderNumber,
    label: `Order ${order.orderNumber}`,
    isDemo: order.mode === "demo",
    properties: { provider: intent.provider },
  }).catch(() => undefined)

  return {
    provider: intent.provider,
    providerOrderId: intent.providerOrderId,
    currency: intent.currency,
    amountMinor: intent.amountMinor,
    clientConfig: intent.clientConfig,
  }
}

async function rebuildClientConfig(
  provider: PaymentProviderId,
  providerOrderId: string,
  order: OrderRow
): Promise<Record<string, string | number>> {
  const { razorpayCredentials, paypalCredentials, paypalEnvironment } = await import("../payments/config")
  if (provider === "razorpay") {
    const credentials = razorpayCredentials()
    return credentials
      ? { keyId: credentials.keyId, orderId: providerOrderId, amount: order.paymentAmountMinor, currency: order.paymentCurrency }
      : {}
  }
  if (provider === "paypal") {
    const credentials = paypalCredentials()
    return credentials
      ? {
          clientId: credentials.clientId,
          paypalOrderId: providerOrderId,
          currency: order.paymentCurrency,
          environment: paypalEnvironment(),
        }
      : {}
  }
  return { simulated: "true", orderNumber: order.orderNumber }
}

/**
 * Takes the money, server-side, and acts on the result.
 *
 * Never called by a browser asserting success — it is called *because* a
 * browser returned, and then it asks the provider what actually happened.
 */
export async function completePayment(input: {
  orderId: string
  providerPaymentId?: string
  signature?: string
  /** Test-only: which outcome the simulated provider should produce. */
  simulate?: SimulatedOutcome
}): Promise<{ status: "paid" | "pending" | "failed" | "cancelled"; message?: string }> {
  const order = await loadOrder(input.orderId)
  if (order.status === "paid" || order.status === "completed") return { status: "paid" }

  const db = getDb()
  const [attempt] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.status, "created")))
    .limit(1)
  if (!attempt?.providerOrderId) {
    throw new ActionError("invalid", "No payment has been started for this order.")
  }

  const providerId = (order.paymentProvider || "demo") as PaymentProviderId
  const provider = paymentProviderFor(providerId, { simulate: input.simulate })

  let result: CaptureResult
  try {
    result = await provider.capture({
      order: forProvider(order),
      providerOrderId: attempt.providerOrderId,
      providerPaymentId: input.providerPaymentId,
      signature: input.signature,
    })
  } catch (error) {
    if (error instanceof PaymentProviderError) {
      await recordFailure(order, attempt.id, error.code, error.message)
      return { status: error.retryable ? "pending" : "failed", message: error.message }
    }
    throw error
  }

  return applyCapture(order, attempt.id, result, "customer return")
}

/**
 * The single transition into `paid`.
 *
 * Takes a capture result from either path and writes the consequences once.
 * Returns early when the order is already paid, which is what makes the
 * webhook and the browser return safe to race.
 */
async function applyCapture(
  order: OrderRow,
  paymentId: string,
  result: CaptureResult,
  source: string
): Promise<{ status: "paid" | "pending" | "failed" | "cancelled"; message?: string }> {
  const db = getDb()

  if (result.outcome === "captured") {
    const already = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, order.id))
      .limit(1)
    if (already[0]?.status === "paid" || already[0]?.status === "completed") return { status: "paid" }

    await db.transaction(async (tx) => {
      await tx
        .update(payments)
        .set({
          // A demo capture is stamped "simulated", never "captured": no query,
          // export or report can mistake a rehearsal for money received.
          status: order.mode === "demo" ? "simulated" : "captured",
          providerPaymentId: result.providerPaymentId ?? "",
          method: result.method ?? "",
          capturedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentId))

      await tx
        .update(orders)
        .set({ status: "paid", paidAt: new Date(), updatedAt: new Date() })
        .where(eq(orders.id, order.id))

      await tx.insert(orderEvents).values({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "paid",
        note:
          order.mode === "demo"
            ? `Simulated payment recorded via ${source}. No money moved.`
            : `Payment verified via ${source}.`,
        changedByName: "Payment service",
      })

      await recordAudit(tx, {
        actor: null,
        action: "order.paid",
        entityType: "order",
        entityId: order.id,
        summary: `${order.orderNumber} marked paid (${order.mode}) via ${source}`,
        metadata: { mode: order.mode, provider: order.paymentProvider, source, total: order.totalAmount },
        request: { ip: null, userAgent: null },
      })
    })

    // Outside the transaction: an invoice or an e-mail must never be able to
    // roll back a payment that has already been taken.
    await fulfilPaidOrder(order.id, result.providerPaymentId ?? "").catch((error) => {
      console.error("[payments] fulfilment failed:", error instanceof Error ? error.message : error)
    })

    /**
     * The analytics record of a successful payment.
     *
     * Written here and nowhere else, because this is the one place that knows
     * the provider verified the money. The public ingestion API refuses this
     * event type outright, so a conversion in the owner's dashboard cannot be
     * manufactured by anything with `curl`.
     *
     * `isDemo` comes from the order, so a rehearsal is recorded and labelled
     * rather than counted as revenue. The event id is derived from the order,
     * so a webhook delivered twice writes one row.
     */
    await recordServerEvent({
      type: "payment_succeeded",
      eventId: `order-paid:${order.id}`,
      path: "/checkout",
      targetId: order.orderNumber,
      label: `Order ${order.orderNumber}`,
      isDemo: order.mode === "demo",
      properties: { provider: order.paymentProvider || "unknown", source, amountMinor: order.paymentAmountMinor },
    }).catch(() => undefined)

    return { status: "paid" }
  }

  if (result.outcome === "pending") {
    await db
      .update(payments)
      .set({ status: "authorized", providerPaymentId: result.providerPaymentId ?? "", updatedAt: new Date() })
      .where(eq(payments.id, paymentId))
    return { status: "pending", message: "Your payment has not been confirmed yet." }
  }

  if (result.outcome === "cancelled") {
    await db.transaction(async (tx) => {
      await tx.update(payments).set({ status: "cancelled", updatedAt: new Date() }).where(eq(payments.id, paymentId))
      await tx.update(orders).set({ status: "cancelled", updatedAt: new Date() }).where(eq(orders.id, order.id))
      await tx.insert(orderEvents).values({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "cancelled",
        note: "The customer cancelled before paying. Nothing was charged.",
        changedByName: "Payment service",
      })
    })
    return { status: "cancelled" }
  }

  await recordFailure(order, paymentId, result.errorCode ?? "declined", result.errorDescription ?? "The payment did not complete.")
  return { status: "failed", message: result.errorDescription }
}

/**
 * Records a failed attempt.
 *
 * The order stays at `pending_payment` on purpose: a declined card is a reason
 * to try again, not a reason to destroy the order the customer built.
 */
async function recordFailure(order: OrderRow, paymentId: string, code: string, description: string): Promise<void> {
  const db = getDb()
  await db.transaction(async (tx) => {
    await tx
      .update(payments)
      .set({ status: "failed", errorCode: code.slice(0, 64), errorDescription: description.slice(0, 500), updatedAt: new Date() })
      .where(eq(payments.id, paymentId))
    await tx
      .update(orders)
      .set({ status: "pending_payment", updatedAt: new Date() })
      .where(eq(orders.id, order.id))
    await tx.insert(orderEvents).values({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: "pending_payment",
      note: `Payment attempt failed (${code}). The order is still held and nothing was charged.`,
      changedByName: "Payment service",
    })
  })
  await notifyPaymentFailed(order.id, description).catch(() => undefined)
}

/**
 * What happens after money arrives: the invoice, then the e-mails.
 *
 * Idempotent throughout, because both the capture and the webhook call it.
 */
export async function fulfilPaidOrder(orderId: string, paymentReference: string): Promise<void> {
  const invoice = await issueInvoiceForOrder(orderId)
  if (paymentReference) await recordInvoicePayment(orderId, paymentReference)
  await notifyOrderPaid(orderId, { invoiceNumber: invoice.invoiceNumber, paymentReference })
}

/**
 * Completes an order that cost nothing.
 *
 * The deliberate omissions are the point: no provider is contacted, no
 * payment row is written, nothing is marked `paid`, and no transaction
 * reference is invented. The order was already `confirmed` when it was
 * placed; this issues its summary document and sends the confirmation.
 *
 * Idempotent, like every other fulfilment path: the document has a unique
 * index per order and the e-mails are dedupe-keyed.
 */
export async function completeZeroValueOrder(orderId: string): Promise<void> {
  const order = await loadOrder(orderId)
  if (!order.zeroValue) {
    throw new ActionError("invalid", "This order has an amount to pay and cannot be completed without one.")
  }

  const document = await issueInvoiceForOrder(orderId)
  await notifyZeroValueOrder(orderId, { documentNumber: document.invoiceNumber }).catch((error) => {
    console.error("[payments] zero-value notification failed:", error instanceof Error ? error.message : error)
  })
}

/** Sends the "order placed" notifications. Called once the order row exists. */
export async function announceNewOrder(orderId: string): Promise<void> {
  await notifyOrderPlaced(orderId).catch((error) => {
    console.error("[payments] order notification failed:", error instanceof Error ? error.message : error)
  })
}

/**
 * Handles a provider callback.
 *
 * The event is stored first, under a unique index on the provider's own event
 * id. That insert is the idempotency mechanism: a replayed webhook conflicts
 * and is dropped before anything can act on it twice.
 */
export async function processWebhook(input: {
  provider: PaymentProviderId
  rawBody: string
  headers: Record<string, string>
}): Promise<{ handled: boolean; reason: string }> {
  // With no gateway involved, no provider knows we exist, so a callback is
  // noise at best and forged at worst.
  if (!usesRealGateway()) return { handled: false, reason: "demo_mode" }

  const provider = paymentProviderFor(input.provider)
  let verification: WebhookResult
  try {
    verification = await provider.verifyWebhook({ rawBody: input.rawBody, headers: input.headers })
  } catch {
    return { handled: false, reason: "verification_error" }
  }

  const db = getDb()

  // Find the order the event is about, where it names one.
  let orderRow: OrderRow | null = null
  let paymentRow: typeof payments.$inferSelect | null = null
  // Most events name the gateway's order. A refund names only the payment it
  // reverses, so the payment id is a second way in rather than a fallback for
  // a failed first lookup.
  let match: typeof payments.$inferSelect | undefined
  if (verification.providerOrderId) {
    ;[match] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerOrderId, verification.providerOrderId))
      .limit(1)
  }
  if (!match && verification.providerPaymentId) {
    ;[match] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerPaymentId, verification.providerPaymentId))
      .limit(1)
  }
  if (match) {
    paymentRow = match
    const [order] = await db.select().from(orders).where(eq(orders.id, match.orderId)).limit(1)
    orderRow = order ?? null
  }

  const [stored] = await db
    .insert(paymentEvents)
    .values({
      orderId: orderRow?.id,
      paymentId: paymentRow?.id,
      provider: input.provider,
      event: verification.event.slice(0, 64),
      providerEventId: verification.eventId.slice(0, 128),
      signatureVerified: verification.verified,
      payload: verification.payload,
    })
    .onConflictDoNothing({ target: paymentEvents.providerEventId })
    .returning({ id: paymentEvents.id })

  if (!stored) return { handled: false, reason: "duplicate" }

  // An unverified callback is kept as evidence and acted on by nobody.
  if (!verification.verified) return { handled: false, reason: "unverified" }
  if (!orderRow || !paymentRow) return { handled: false, reason: "unknown_order" }

  if (verification.outcome === "captured") {
    // The provider's own figure must match what we asked for. A mismatch is
    // never reconciled silently.
    if (verification.amountMinor !== undefined && verification.amountMinor !== orderRow.paymentAmountMinor) {
      await markProcessed(stored.id)
      return { handled: false, reason: "amount_mismatch" }
    }
    await applyCapture(
      orderRow,
      paymentRow.id,
      {
        outcome: "captured",
        providerPaymentId: verification.providerPaymentId,
        method: verification.method,
        amountMinor: verification.amountMinor,
        currency: verification.currency,
        raw: verification.payload,
      },
      "webhook"
    )
  } else if (verification.outcome === "failed") {
    await recordFailure(orderRow, paymentRow.id, verification.errorCode ?? "declined", verification.errorDescription ?? "The payment was declined.")
  } else if (verification.outcome === "refunded") {
    await applyRefund(orderRow, paymentRow, verification.amountMinor ?? paymentRow.amount)
  }

  await markProcessed(stored.id)
  return { handled: true, reason: verification.outcome }
}

async function markProcessed(eventId: string): Promise<void> {
  await getDb().update(paymentEvents).set({ processedAt: new Date() }).where(eq(paymentEvents.id, eventId))
}

/** A refund is an amount, so a partial one leaves the payment partly captured. */
async function applyRefund(order: OrderRow, payment: typeof payments.$inferSelect, amountMinor: number): Promise<void> {
  const refunded = Math.min(payment.amount, payment.refundedAmount + amountMinor)
  const fully = refunded >= payment.amount
  await getDb().transaction(async (tx) => {
    await tx
      .update(payments)
      .set({ refundedAmount: refunded, refundedAt: new Date(), status: fully ? "refunded" : payment.status, updatedAt: new Date() })
      .where(eq(payments.id, payment.id))
    if (fully) {
      await tx.update(orders).set({ status: "refunded", updatedAt: new Date() }).where(eq(orders.id, order.id))
      await tx.insert(orderEvents).values({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "refunded",
        note: "Refund confirmed by the provider.",
        changedByName: "Payment service",
      })
    }
  })
}
