/**
 * Places one zero-value demo order through the real services.
 *
 * Run: npm run demo:zero-order
 *
 * Creates the demo product if it is absent, places an order for it, and shows
 * what the database holds afterwards. Proves the thing that matters: no
 * gateway is contacted, nothing is marked paid, no payment row exists, no
 * statutory invoice number is consumed, and no transaction reference is
 * invented.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const DEMO_SLUG = "saraswati-checkout-demo-product"
const TESTER = "support@saraswatitechnologies.in"

async function main() {
  const { emailDemoMode, demoRecipient } = await import("@/lib/server/mail")
  if (!emailDemoMode()) {
    console.error("EMAIL_DEMO_MODE is off. Refusing to run.")
    process.exit(1)
  }

  const { getDb } = await import("@/lib/server/db/client")
  const { emailLog, invoices, orderEvents, orders, payments, productPricing, products } = await import("@/lib/server/db/schema")
  const { eq } = await import("drizzle-orm")
  const { placeOrder } = await import("@/lib/server/services/order-service")
  const { completeZeroValueOrder } = await import("@/lib/server/services/payment-service")
  const { renderInvoice } = await import("@/lib/server/services/invoice-service")

  const db = getDb()

  // The allowlist is what keeps this product away from the public; the script
  // adds only the owner's own testing address for the duration of the run.
  process.env.DEMO_PRODUCT_ALLOWLIST = TESTER

  const [existing] = await db.select().from(products).where(eq(products.slug, DEMO_SLUG))
  if (!existing) {
    await db.insert(products).values({
      slug: DEMO_SLUG,
      title: "Saraswati Checkout Demo Product",
      shortDescription: "A zero-value test article. Not for sale and not provisioned.",
      category: "ERP Solutions",
      deployment: "Cloud",
      status: "published",
      isDemo: true,
      showInCatalogue: false,
      primaryImage: "/images/generated/products/sap-business-one.png",
      publishedAt: new Date(),
    })
    await db.insert(productPricing).values({
      productSlug: DEMO_SLUG,
      pricingMode: "fixed",
      priceAmount: 0,
      currency: "INR",
      taxRatePercent: 18,
      taxInclusive: true,
    })
    console.log("created the demo product (hidden from the catalogue)\n")
  } else {
    console.log("demo product already exists\n")
  }

  console.log("placing a zero-value order…")
  const order = await placeOrder(
    {
      fullName: "Internal Tester",
      email: TESTER,
      phone: "",
      company: "Saraswati Technologies",
      gstin: "",
      addressLine: "RV-2, Ridhi Sidhi Enclave",
      city: "Sri Ganganagar",
      postalCode: "335001",
      countryCode: "IN",
      country: "India",
      stateCode: "RJ",
      state: "Rajasthan",
      provider: "demo",
      lines: [{ productSlug: DEMO_SLUG, quantity: 1 }],
    },
    { ip: "203.0.113.77", userAgent: "demo-zero-order" }
  )

  console.log(`  order        : ${order.orderNumber}`)
  console.log(`  zero value   : ${order.zeroValue}`)
  console.log(`  provider     : ${order.provider}`)

  await completeZeroValueOrder(order.id)

  const [stored] = await db.select().from(orders).where(eq(orders.id, order.id))
  const paymentRows = await db.select().from(payments).where(eq(payments.orderId, order.id))
  const [document] = await db.select().from(invoices).where(eq(invoices.orderId, order.id))
  const events = await db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id))
  const pdf = await renderInvoice(order.id)
  const sent = await db.select().from(emailLog).where(eq(emailLog.orderId, order.id))

  console.log("\n── what the database holds ─────────────────────────────────")
  console.log(`  order status      : ${stored.status}   (must be "confirmed", never "paid")`)
  console.log(`  zero_value        : ${stored.zeroValue}`)
  console.log(`  payment_provider  : ${stored.paymentProvider === "" ? "(none)" : stored.paymentProvider}`)
  console.log(`  total             : Rs. ${stored.totalAmount}`)
  console.log(`  payment rows      : ${paymentRows.length}   (must be 0 — there was no payment)`)
  console.log(`  document          : ${document?.invoiceNumber} (${document?.kind})`)
  console.log(`  document file     : ${pdf?.filename}`)
  console.log(`  timeline          : ${events.map((event) => event.toStatus).join(" → ")}`)

  console.log("\n── e-mail delivery ─────────────────────────────────────────")
  for (const row of sent) console.log(`  ${row.templateKey.padEnd(24)} ${row.status.padEnd(7)} → ${row.toEmail}`)
  const claimedPaid = sent.some((row) => row.templateKey === "payment_successful")
  console.log(`\n  payment-successful sent: ${claimedPaid ? "YES — WRONG" : "no (correct)"}`)
  console.log(`  redirected to          : ${demoRecipient()}`)

  const ok =
    stored.status === "confirmed" &&
    stored.zeroValue &&
    stored.paymentProvider === "" &&
    paymentRows.length === 0 &&
    document?.kind === "demo" &&
    document.invoiceNumber.startsWith("DEMO/") &&
    !claimedPaid &&
    sent.every((row) => row.status === "sent")

  console.log(`\n  ${ok ? "All zero-value guarantees hold." : "A GUARANTEE FAILED — see above."}`)
  console.log(`  Customer order page: /orders/${order.accessToken}`)
  if (!ok) process.exitCode = 1
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error("demo zero order failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
