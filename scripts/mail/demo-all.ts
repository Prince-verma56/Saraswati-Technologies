/**
 * Sends every supported transactional e-mail to the demo inbox.
 *
 * Run: npm run mail:demo            (send all)
 *      npm run mail:demo -- --list  (list them, send nothing)
 *      npm run mail:demo -- --only payment_successful
 *
 * Forces EMAIL_DEMO_MODE on for the duration, so every message is redirected
 * to the test inbox, prefixed [DEMO] and banner-marked as a simulation — no
 * real customer can be contacted by running this.
 *
 * No order is created, no payment is attempted and Razorpay is never
 * contacted. The invoice PDF is a demo document, watermarked accordingly.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()
// Belt and braces: whatever .env.local says, this script never writes to a
// real customer.
process.env.EMAIL_DEMO_MODE = "true"

async function main() {
  const { EMAIL_TEMPLATES, DELIBERATELY_ABSENT } = await import("@/lib/email/catalogue")
  const { demoInvoiceSnapshot, demoPlaceholders, DEMO_ORDER_ROWS } = await import("@/lib/server/email/samples")
  const { ensureEmailTemplates, sendTemplate, demoRecipient } = await import("@/lib/server/email/service")
  const { renderInvoicePdf } = await import("@/lib/server/invoice/pdf")
  const { readBusinessIdentity, readCompanySettings } = await import("@/lib/server/services/settings-service")

  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null
  const list = process.argv.includes("--list")

  const templates = EMAIL_TEMPLATES.filter((template) => !only || template.key === only)

  if (list) {
    console.log(`${EMAIL_TEMPLATES.length} templates in the catalogue:\n`)
    for (const template of EMAIL_TEMPLATES) {
      console.log(`  ${template.key.padEnd(24)} ${template.audience.padEnd(9)} ${template.name}`)
    }
    console.log("\nDeliberately not implemented:")
    for (const absent of DELIBERATELY_ABSENT) console.log(`  ${absent.key.padEnd(24)} ${absent.reason}`)
    return
  }

  const seeded = await ensureEmailTemplates().catch(() => 0)
  if (seeded > 0) console.log(`seeded ${seeded} template(s) into the database\n`)

  // The invoice PDF, rendered once and attached where the template asks for it.
  const company = await readCompanySettings().catch(() => null)
  const identity = await readBusinessIdentity().catch(() => null)
  const seller = {
    name: company?.companyName ?? "Saraswati Technologies",
    addressLines: (company?.address ?? "").split(/,\s*/).filter(Boolean),
    // Only the company's own verified identifier, never an invented one.
    gstin: identity?.gstin || undefined,
    email: company?.supportEmail,
    phone: company?.primaryPhone,
  }
  const pdfBytes = await renderInvoicePdf(demoInvoiceSnapshot(seller))
  const attachment = {
    filename: "DEMO-INVOICE-NOT-A-TAX-INVOICE.pdf",
    content: Buffer.from(pdfBytes),
    contentType: "application/pdf",
  }
  console.log(`demo invoice PDF rendered: ${(pdfBytes.byteLength / 1024).toFixed(1)} KB`)
  console.log(`delivering everything to: ${demoRecipient()}\n`)

  let sent = 0
  let failed = 0
  for (const template of templates) {
    const result = await sendTemplate({
      key: template.key,
      // The address a real send would use. Demo mode redirects it, and the
      // message says so in its own banner.
      to: template.audience === "admin" ? "team@example.com" : "demo.customer@example.com",
      data: demoPlaceholders(),
      rows: template.key.startsWith("order") || template.key.startsWith("payment") || template.key === "invoice_issued" || template.key === "requisition_received"
        ? DEMO_ORDER_ROWS
        : undefined,
      attachments: template.attachesInvoice ? [attachment] : undefined,
      // A fresh key per run, so repeated runs are not swallowed as duplicates.
      dedupeKey: `demo-run:${template.key}:${Date.now()}`,
    })

    const status = result.ok ? "sent" : result.skipped ? `skipped (${result.skipped})` : `FAILED - ${result.error}`
    console.log(`  ${template.key.padEnd(24)} ${status}`)
    if (result.ok) sent += 1
    else failed += 1
  }

  console.log(`\n${sent} sent, ${failed} not sent.`)
  if (failed > 0) process.exitCode = 1
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error("demo run failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
