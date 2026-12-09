/**
 * Writes the demo invoice PDF to disk so the layout can be inspected without
 * sending an e-mail. Development only.
 *
 * Run: npx tsx --conditions=react-server scripts/mail/demo-invoice.ts <path>
 */
import { writeFile } from "node:fs/promises"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { demoInvoiceSnapshot } = await import("@/lib/server/email/samples")
  const { renderInvoicePdf } = await import("@/lib/server/invoice/pdf")
  const { readBusinessIdentity, readCompanySettings } = await import("@/lib/server/services/settings-service")

  const company = await readCompanySettings().catch(() => null)
  const identity = await readBusinessIdentity().catch(() => null)
  const bytes = await renderInvoicePdf(
    demoInvoiceSnapshot({
      name: company?.companyName ?? "Saraswati Technologies",
      addressLines: (company?.address ?? "").split(/,\s*/).filter(Boolean),
      gstin: identity?.gstin || undefined,
      email: company?.supportEmail,
      phone: company?.primaryPhone,
    })
  )

  const target = process.argv[2] ?? "demo-invoice.pdf"
  await writeFile(target, bytes)
  console.log(`wrote ${target} (${(bytes.byteLength / 1024).toFixed(1)} KB)`)
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
