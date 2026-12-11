import "server-only"
import { eq } from "drizzle-orm"
import { formatRupees } from "@/lib/pricing/format"
import { getDb } from "../db/client"
import { orderItems, orders } from "../db/schema"
import { emailImageUrl } from "../email/brand"
import { sendTemplate, type EmailContent } from "../email/service"
import { adminNotificationAddress } from "../mail"
import { fromMinorUnits } from "../payments/money"
import { renderInvoice } from "./invoice-service"
import { appUrl } from "./order-service"

/**
 * The e-mails an order produces, and only those.
 *
 * Three moments are worth a message: the order exists, the payment succeeded,
 * the payment failed. Adding to a bag, changing a quantity, opening the
 * checkout — none of those are events, and the catalogue refuses those keys
 * outright so they cannot be added by accident.
 *
 * Every send carries a dedupe key built from the order, so the webhook and the
 * browser return racing each other produces one e-mail, not two.
 */

type OrderRow = typeof orders.$inferSelect
type ItemRow = typeof orderItems.$inferSelect

async function load(orderId: string): Promise<{ order: OrderRow; items: ItemRow[] } | null> {
  const db = getDb()
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!order) return null
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(orderItems.position)
  return { order, items }
}

function money(order: OrderRow, amount: number): string {
  return formatRupees(amount)
}

/** What the customer is actually charged, stated plainly when it is not rupees. */
function chargeLine(order: OrderRow): string | null {
  if (order.paymentCurrency === "INR") return null
  const amount = fromMinorUnits(order.paymentAmountMinor, order.paymentCurrency)
  return `${order.paymentCurrency} ${amount} (converted at ${order.exchangeRate ?? "—"} per ₹1)`
}

function productCards(items: ItemRow[]): EmailContent["products"] {
  return items.map((item) => {
    const configuration = item.configuration as { image?: string; category?: string }
    return {
      title: item.productTitle,
      category: [item.deployment, configuration.category].filter(Boolean).join(" · ") || undefined,
      imageUrl: emailImageUrl(configuration.image),
      chips: [
        ...(item.durationLabel ? [{ label: "Access duration", value: item.durationLabel }] : []),
        ...(item.userLabel ? [{ label: "Users", value: item.userLabel }] : []),
        { label: "Instances", value: String(item.instanceQuantity) },
      ],
      lineTotal: formatRupees(item.lineSubtotal - item.lineDiscount),
    }
  })
}

function summary(order: OrderRow): EmailContent["summary"] {
  const snapshot = order.pricingSnapshot as {
    tax?: { lines?: { label: string; ratePercent: number; amount: number }[] }
  }
  const taxLines = snapshot?.tax?.lines ?? []
  const charge = chargeLine(order)

  return {
    lines: [
      { label: "Subtotal", value: money(order, order.subtotalAmount) },
      ...(order.discountAmount > 0
        ? [{ label: order.couponCode ? `Discount (${order.couponCode})` : "Discount", value: `−${money(order, order.discountAmount)}`, discount: true }]
        : []),
      { label: "Taxable value", value: money(order, order.taxableAmount) },
      ...taxLines.map((line) => ({
        label: `${line.label} @ ${line.ratePercent}%`,
        value: money(order, line.amount),
      })),
    ],
    total: {
      label: "Total",
      value: money(order, order.totalAmount),
      note: charge ? `Charged as ${charge}` : undefined,
    },
  }
}

function customerMeta(order: OrderRow, extra: { label: string; value: string }[] = []) {
  return [
    { label: "Order reference", value: order.orderNumber },
    { label: "Order date", value: order.placedAt?.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) ?? "" },
    ...extra,
  ]
}

function placeholders(order: OrderRow, extra: Record<string, string> = {}): Record<string, string> {
  return {
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    order_number: order.orderNumber,
    order_token: order.accessToken,
    order_date: order.placedAt?.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) ?? "",
    order_total: formatRupees(order.totalAmount),
    order_status: order.status.replace(/_/g, " "),
    product_summary: "",
    payment_mode: order.mode === "demo" ? "Demo — no payment taken" : order.paymentProvider,
    ...extra,
  }
}

/** The team's notification that an order exists and is awaiting payment. */
export async function notifyOrderPlaced(orderId: string): Promise<void> {
  const loaded = await load(orderId)
  if (!loaded) return
  const { order, items } = loaded

  await sendTemplate({
    key: "order_admin",
    to: adminNotificationAddress(),
    data: placeholders(order, { customer_email: order.customerEmail }),
    content: {
      meta: customerMeta(order, [
        { label: "Customer", value: order.customerName },
        { label: "E-mail", value: order.customerEmail },
        { label: "Phone", value: order.customerPhone || "Not provided" },
        { label: "Company", value: order.company || "Not provided" },
        { label: "Billing country", value: [order.billingState, order.billingCountry].filter(Boolean).join(", ") },
        { label: "Payment status", value: order.status === "paid" ? "Paid" : "Awaiting payment" },
        { label: "Payment method", value: order.paymentProvider || "—" },
      ]),
      products: productCards(items),
      summary: summary(order),
    },
    orderId: order.id,
    dedupeKey: `order:${order.id}:admin_placed`,
  })
}

/**
 * The confirmation for an order that cost nothing.
 *
 * It is a separate function from `notifyOrderPaid` on purpose: that one says a
 * payment succeeded, and for this order none was taken. Reusing it and hoping
 * the wording came out right is how a customer receives a receipt for money
 * they never spent.
 */
export async function notifyZeroValueOrder(orderId: string, detail: { documentNumber: string }): Promise<void> {
  const loaded = await load(orderId)
  if (!loaded) return
  const { order, items } = loaded

  const document = await renderInvoice(order.id).catch(() => null)
  const attachments = document
    ? [{ filename: document.filename, content: Buffer.from(document.bytes), contentType: "application/pdf" }]
    : []

  const meta = customerMeta(order, [
    { label: "Payment status", value: "Not required — zero-value order" },
    { label: "Amount due", value: formatRupees(0) },
    { label: "Document", value: detail.documentNumber },
  ])

  await sendTemplate({
    key: "order_zero_value",
    to: order.customerEmail,
    data: placeholders(order, { document_number: detail.documentNumber }),
    content: { meta, products: productCards(items), summary: summary(order) },
    attachments,
    orderId: order.id,
    dedupeKey: `order:${order.id}:zero_value`,
  })

  await sendTemplate({
    key: "order_admin",
    to: adminNotificationAddress(),
    data: placeholders(order, { customer_email: order.customerEmail }),
    content: {
      meta: [...meta, { label: "Customer", value: `${order.customerName} · ${order.customerEmail}` }],
      products: productCards(items),
      summary: summary(order),
    },
    orderId: order.id,
    dedupeKey: `order:${order.id}:admin_zero_value`,
  })
}

/** The customer's confirmation, carrying the invoice PDF. */
export async function notifyOrderPaid(
  orderId: string,
  detail: { invoiceNumber: string; paymentReference: string }
): Promise<void> {
  const loaded = await load(orderId)
  if (!loaded) return
  const { order, items } = loaded

  const invoice = await renderInvoice(order.id).catch(() => null)
  const attachments = invoice
    ? [{ filename: invoice.filename, content: Buffer.from(invoice.bytes), contentType: "application/pdf" }]
    : []

  const meta = customerMeta(order, [
    { label: "Payment status", value: order.mode === "demo" ? "Paid — simulated, no money moved" : "Paid" },
    { label: "Payment reference", value: detail.paymentReference || "—" },
    { label: "Invoice", value: detail.invoiceNumber },
  ])

  await sendTemplate({
    key: "payment_successful",
    to: order.customerEmail,
    data: placeholders(order, {
      payment_reference: detail.paymentReference || "—",
      invoice_number: detail.invoiceNumber,
    }),
    content: { meta, products: productCards(items), summary: summary(order) },
    attachments,
    orderId: order.id,
    // One confirmation per order, whichever path gets here first.
    dedupeKey: `order:${order.id}:payment_successful`,
  })

  // The team hears about it too, without a second copy of the invoice.
  await sendTemplate({
    key: "order_admin",
    to: adminNotificationAddress(),
    data: placeholders(order, { customer_email: order.customerEmail }),
    content: {
      meta: [...meta, { label: "Customer", value: `${order.customerName} · ${order.customerEmail}` }],
      products: productCards(items),
      summary: summary(order),
    },
    orderId: order.id,
    dedupeKey: `order:${order.id}:admin_paid`,
  })
}

/** Tells the customer the payment did not go through, and that nothing was charged. */
export async function notifyPaymentFailed(orderId: string, reason: string): Promise<void> {
  const loaded = await load(orderId)
  if (!loaded) return
  const { order, items } = loaded

  await sendTemplate({
    key: "payment_failed",
    to: order.customerEmail,
    data: placeholders(order, { failure_reason: reason }),
    content: {
      meta: customerMeta(order, [{ label: "Payment status", value: "Not completed — nothing charged" }]),
      products: productCards(items),
      summary: summary(order),
    },
    orderId: order.id,
    // Keyed by the minute: a customer who retries twice in an hour should hear
    // about both, but a double callback in the same second should not.
    dedupeKey: `order:${order.id}:payment_failed:${new Date().toISOString().slice(0, 16)}`,
  })
}

/** The customer-facing link to their own order. */
export function orderUrl(order: { accessToken: string }): string {
  return `${appUrl()}/orders/${order.accessToken}`
}
