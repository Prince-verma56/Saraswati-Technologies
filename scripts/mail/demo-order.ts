/**
 * Drives one complete demo purchase through the real code path.
 *
 * Run: npm run demo:order
 *
 * It calls the same services the checkout calls — place, start, capture,
 * invoice, notify — rather than a special test route, so what it proves is
 * what a customer would get. Nothing is simulated except the gateway itself.
 *
 * Safe by construction: it refuses to run unless payments are in demo mode, no
 * payment provider is contacted, the order and its invoice are stamped as a
 * rehearsal, and e-mail demo mode redirects every message to the owner inbox.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { livePaymentsEnabled } = await import("@/lib/server/env")
  if (livePaymentsEnabled()) {
    console.error("Live payments are enabled. This script only runs against demo mode; refusing.")
    process.exit(1)
  }

  const { getDb } = await import("@/lib/server/db/client")
  const { emailLog, invoices, orderEvents, orders, payments } = await import("@/lib/server/db/schema")
  const { eq } = await import("drizzle-orm")
  const { placeOrder } = await import("@/lib/server/services/order-service")
  const { announceNewOrder, completePayment, startPayment } = await import("@/lib/server/services/payment-service")
  const { renderInvoice } = await import("@/lib/server/services/invoice-service")
  const { demoRecipient, emailDemoMode } = await import("@/lib/server/mail")
  const { ensureEmailTemplates } = await import("@/lib/server/email/service")

  await ensureEmailTemplates().catch(() => 0)

  console.log("payment mode     : demo (no provider is contacted)")
  console.log("e-mail demo mode :", emailDemoMode() ? `ON — everything goes to ${demoRecipient()}` : "OFF")
  if (!emailDemoMode()) {
    console.error("\nEMAIL_DEMO_MODE is off. Refusing to run: this would e-mail the address on the order.")
    process.exit(1)
  }

  // Two systems with different shapes, so the invoice and the e-mail are
  // exercised against more than one neat line.
  //
  // Both are sold by the duration × users grid, so both name a configuration.
  // A line without one is not purchasable at all — the "from" amount on the
  // card is the cheapest cell, not a price anything can be bought at.
  const lines = [
    { productSlug: "sap-s-4hana-2025-with-fiori-faa", quantity: 1, config: { months: 1, users: 50 } },
    { productSlug: "sap-ecc-6-0-ehp8-ides", quantity: 2, config: { months: 3, users: 1 } },
  ]

  console.log("\nplacing the order…")
  const order = await placeOrder(
    {
      fullName: "Demo Customer",
      email: "demo.customer@example.com",
      phone: "+91 98765 43210",
      company: "Sample Buyer Pvt Ltd",
      gstin: "",
      addressLine: "221B Example Street",
      city: "Jaipur",
      postalCode: "302001",
      countryCode: "IN",
      country: "India",
      stateCode: "RJ",
      state: "Rajasthan",
      provider: "demo",
      lines,
    },
    { ip: `203.0.113.${Math.floor(Math.random() * 250)}`, userAgent: "demo-order-script" },
    // A script may rehearse a paid order; the customer-facing checkout may not.
    { allowSimulatedPayment: true }
  )

  console.log(`  order          : ${order.orderNumber} (${order.mode})`)
  console.log(`  total          : Rs. ${order.totalAmount.toLocaleString("en-IN")}`)
  console.log(`  charged as     : ${order.paymentCurrency} ${order.paymentAmountMinor} (minor units)`)

  await announceNewOrder(order.id)

  console.log("\nstarting the payment…")
  const started = await startPayment(order.id)
  console.log(`  provider       : ${started.provider}`)
  console.log(`  provider order : ${started.providerOrderId}`)

  console.log("\ncapturing…")
  const captured = await completePayment({ orderId: order.id })
  console.log(`  outcome        : ${captured.status}`)

  const db = getDb()
  const [stored] = await db.select().from(orders).where(eq(orders.id, order.id))
  const [payment] = await db.select().from(payments).where(eq(payments.orderId, order.id))
  const [invoice] = await db.select().from(invoices).where(eq(invoices.orderId, order.id))
  const events = await db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id))
  const sent = await db.select().from(emailLog).where(eq(emailLog.orderId, order.id))
  const pdf = await renderInvoice(order.id)

  console.log("\n── what the database holds ─────────────────────────────────")
  console.log(`  order status   : ${stored.status}`)
  console.log(`  payment status : ${payment?.status} (${payment?.providerPaymentId})`)
  console.log(`  tax treatment  : ${stored.taxTreatment}, taxable Rs. ${stored.taxableAmount.toLocaleString("en-IN")}, tax Rs. ${stored.taxAmount.toLocaleString("en-IN")}`)
  console.log(`  invoice        : ${invoice?.invoiceNumber} (${invoice?.kind})`)
  console.log(`  invoice PDF    : ${pdf ? `${(pdf.bytes.byteLength / 1024).toFixed(1)} KB — ${pdf.filename}` : "none"}`)
  console.log(`  timeline       : ${events.map((event) => event.toStatus).join(" → ")}`)

  console.log("\n── e-mail delivery ─────────────────────────────────────────")
  for (const row of sent) {
    console.log(`  ${row.templateKey.padEnd(20)} ${row.status.padEnd(7)} → ${row.toEmail}`)
    if (row.error) console.log(`      error: ${row.error}`)
  }

  const failed = sent.filter((row) => row.status !== "sent")
  console.log(`\n  ${sent.length} message(s), ${failed.length} not delivered.`)
  console.log(`\n  Customer order page: /orders/${order.accessToken}`)

  if (stored.status !== "paid" || !invoice || failed.length > 0) process.exitCode = 1
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error("demo order failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
