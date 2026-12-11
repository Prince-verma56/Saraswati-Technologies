import "server-only"
import { and, eq, sql } from "drizzle-orm"
import { amountInWords } from "../email/samples"
import { getDb, type Executor } from "../db/client"
import { invoices, invoiceSequences, orderItems, orders } from "../db/schema"
import { ActionError } from "../errors"
import { renderInvoicePdf, type InvoiceSnapshot } from "../invoice/pdf"
import { readBusinessIdentity, readCompanySettings } from "./settings-service"

/**
 * Issuing an invoice.
 *
 * Three rules, each of which exists because the alternative is a real problem:
 *
 *  1. **Never before payment.** A tax invoice asserts that money was received.
 *     It is issued from a captured payment and from nothing else; a pending or
 *     failed order has no document.
 *  2. **Once per order, ever.** A unique index on `order_id` makes a second
 *     issue impossible rather than unlikely, which matters because the capture
 *     path and the webhook path both try.
 *  3. **Demo numbering is a separate series.** A rehearsal must never consume
 *     a real invoice number: the sequence is keyed on kind *and* financial
 *     year, so demo runs cannot leave gaps in the statutory series.
 *
 * The PDF is not stored. Everything it renders is frozen in `snapshot` at
 * issue, so re-rendering is deterministic — the same bytes in five years,
 * regardless of what the company's address or tax rate has become since. That
 * is a stronger guarantee than a file on a disk, and it cannot go missing.
 */

/** Indian financial year, which runs April to March. */
export function financialYearFor(date: Date): string {
  const year = date.getFullYear()
  const start = date.getMonth() >= 3 ? year : year - 1
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`
}

/**
 * The next serial for a kind and year, allocated under a row lock.
 *
 * `ON CONFLICT ... DO UPDATE` with a returning clause makes this one atomic
 * statement: two orders paid in the same instant get different numbers, and
 * neither waits on an application-level lock.
 */
async function nextSerial(tx: Executor, kind: "tax_invoice" | "demo", financialYear: string): Promise<number> {
  const [row] = await tx
    .insert(invoiceSequences)
    .values({ kind, financialYear, nextSerial: 2 })
    .onConflictDoUpdate({
      target: [invoiceSequences.kind, invoiceSequences.financialYear],
      set: { nextSerial: sql`${invoiceSequences.nextSerial} + 1`, updatedAt: new Date() },
    })
    .returning({ next: invoiceSequences.nextSerial })
  // The row now holds the *next* serial, so this issue takes the one before it.
  return row.next - 1
}

function invoiceNumberFor(kind: "tax_invoice" | "demo", financialYear: string, serial: number): string {
  const padded = String(serial).padStart(4, "0")
  return kind === "demo" ? `DEMO/${financialYear}/${padded}` : `ST/${financialYear}/${padded}`
}

export interface IssuedInvoice {
  id: string
  invoiceNumber: string
  kind: "tax_invoice" | "demo"
  issuedAt: Date
  /** True when this call created it; false when it already existed. */
  created: boolean
}

/**
 * Issues the invoice for a paid order, or returns the one already issued.
 *
 * Safe to call from the capture path and the webhook path and a retry of
 * either: the second caller gets the first caller's document.
 */
export async function issueInvoiceForOrder(orderId: string): Promise<IssuedInvoice> {
  const db = getDb()

  const [existing] = await db.select().from(invoices).where(eq(invoices.orderId, orderId)).limit(1)
  if (existing) {
    return {
      id: existing.id,
      invoiceNumber: existing.invoiceNumber,
      kind: existing.kind as "tax_invoice" | "demo",
      issuedAt: existing.issuedAt,
      created: false,
    }
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  if (!order) throw new ActionError("not_found", "That order does not exist.")

  // A zero-value order gets a summary, never a tax invoice: no money was
  // received, so there is nothing for a statutory document to attest to.
  // It also never consumes a number from the real series.
  const kind: "tax_invoice" | "demo" = order.mode === "live" && !order.zeroValue ? "tax_invoice" : "demo"

  // A live, priced order must actually be paid first. A demo or zero-value
  // order is documented as such precisely so the pipeline can be seen whole.
  if (
    kind === "tax_invoice" &&
    order.status !== "paid" &&
    order.status !== "completed" &&
    order.status !== "processing"
  ) {
    throw new ActionError("invalid", "An invoice is only issued once payment has been verified.")
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(orderItems.position)
  const snapshot = await buildSnapshot(order, items, kind)

  try {
    const result = await db.transaction(async (tx) => {
      const issuedAt = new Date()
      const financialYear = financialYearFor(issuedAt)
      const serial = await nextSerial(tx, kind, financialYear)
      const invoiceNumber = invoiceNumberFor(kind, financialYear, serial)

      const [row] = await tx
        .insert(invoices)
        .values({
          orderId,
          kind,
          invoiceNumber,
          serial,
          financialYear,
          issuedAt,
          snapshot: { ...snapshot, invoiceNumber, invoiceDate: formatDate(issuedAt) } as unknown as Record<string, unknown>,
        })
        .returning({ id: invoices.id })

      return { id: row.id, invoiceNumber, kind, issuedAt, created: true }
    })
    return result
  } catch (error) {
    // Lost the race against the other path: return what it issued.
    const [raced] = await db.select().from(invoices).where(eq(invoices.orderId, orderId)).limit(1)
    if (raced) {
      return {
        id: raced.id,
        invoiceNumber: raced.invoiceNumber,
        kind: raced.kind as "tax_invoice" | "demo",
        issuedAt: raced.issuedAt,
        created: false,
      }
    }
    throw error
  }
}

/** The PDF for an issued invoice, rendered from its frozen snapshot. */
export async function renderInvoice(orderId: string): Promise<{ filename: string; bytes: Uint8Array } | null> {
  const [invoice] = await getDb().select().from(invoices).where(eq(invoices.orderId, orderId)).limit(1)
  if (!invoice) return null
  const snapshot = invoice.snapshot as unknown as InvoiceSnapshot
  const bytes = await renderInvoicePdf(snapshot)
  const safe = invoice.invoiceNumber.replace(/[^A-Za-z0-9]+/g, "-")
  const isSummary = snapshot.documentTitle?.includes("SUMMARY")
  return {
    filename:
      invoice.kind !== "demo"
        ? `Invoice-${safe}.pdf`
        : isSummary
          ? `DEMO-ORDER-SUMMARY-NOT-A-TAX-INVOICE-${safe}.pdf`
          : `DEMO-INVOICE-NOT-A-TAX-INVOICE-${safe}.pdf`,
    bytes,
  }
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
}

type OrderRow = typeof orders.$inferSelect
type ItemRow = typeof orderItems.$inferSelect

async function buildSnapshot(order: OrderRow, items: ItemRow[], kind: "tax_invoice" | "demo"): Promise<InvoiceSnapshot> {
  const [company, identity] = await Promise.all([
    readCompanySettings().catch(() => null),
    readBusinessIdentity().catch(() => null),
  ])

  const stored = order.pricingSnapshot as { tax?: { lines?: { label: string; ratePercent: number; amount: number }[]; lutReference?: string | null } }
  const taxLines = stored?.tax?.lines ?? []

  const buyerAddress = [order.company, order.billingAddress, [order.billingCity, order.billingPostalCode].filter(Boolean).join(" ")]
    .map((line) => line.trim())
    .filter(Boolean)

  const notes =
    order.zeroValue
      ? [
          "ZERO-VALUE DEMO ORDER - NO PAYMENT REQUIRED.",
          "No payment was due, no payment provider was contacted, and no money was received.",
          "This is not a tax invoice and has no accounting validity.",
        ]
      : kind === "demo"
      ? [
          "This document was produced by a simulated transaction for testing purposes.",
          "It is not a tax invoice, no payment was received, and it has no accounting validity.",
          "Bank details are deliberately omitted from demo documents.",
        ]
      : [
          ...(stored?.tax?.lutReference
            ? [`Supply meant for export under LUT/bond without payment of IGST. LUT: ${stored.tax.lutReference}`]
            : []),
          ...(order.paymentCurrency !== "INR"
            ? [
                `Charged in ${order.paymentCurrency} at the published rate of ${order.exchangeRate ?? "—"} per INR; ` +
                  `the rupee amount above is the figure of record.`,
              ]
            : []),
        ]

  return {
    kind,
    documentTitle: order.zeroValue ? "DEMO ORDER SUMMARY" : undefined,
    // Replaced at issue with the allocated number and date.
    invoiceNumber: "",
    invoiceDate: formatDate(new Date()),
    orderNumber: order.orderNumber,
    placeOfSupply: [order.billingState, order.billingStateCode ? `(${order.billingStateCode})` : ""].filter(Boolean).join(" "),
    paymentStatus: order.zeroValue ? "Not required - zero value" : kind === "demo" ? "Simulated - unpaid" : "Paid",
    paymentReference: "",
    seller: {
      name: company?.companyName ?? "Saraswati Technologies",
      addressLines: (company?.address ?? "").split(/,\s*/).filter(Boolean),
      // Only the company's own verified identifier, never an invented one.
      gstin: identity?.gstin || undefined,
      email: company?.supportEmail,
      phone: company?.primaryPhone,
    },
    buyer: {
      name: order.customerName,
      addressLines: buyerAddress,
      gstin: order.gstin || undefined,
      email: order.customerEmail,
      phone: order.customerPhone || undefined,
    },
    lines: items.map((item) => ({
      description: item.productTitle,
      durationLabel: item.durationLabel || undefined,
      userLabel: item.userLabel || undefined,
      instances: item.instanceQuantity,
      sacCode: "998315",
      unitAmount: item.unitAmount,
      lineTotal: item.lineSubtotal - item.lineDiscount,
    })),
    subtotal: order.subtotalAmount,
    discount: order.discountAmount,
    taxableValue: order.taxableAmount,
    taxLines,
    total: order.totalAmount,
    amountInWords: amountInWords(order.totalAmount),
    currencySymbol: "Rs.",
    notes: notes.filter(Boolean),
  }
}

/** Updates the issued snapshot with the payment reference, once one exists. */
export async function recordInvoicePayment(orderId: string, reference: string): Promise<void> {
  const db = getDb()
  const [invoice] = await db.select().from(invoices).where(eq(invoices.orderId, orderId)).limit(1)
  if (!invoice) return
  const snapshot = invoice.snapshot as Record<string, unknown>
  if (snapshot.paymentReference === reference) return
  await db
    .update(invoices)
    .set({ snapshot: { ...snapshot, paymentReference: reference } })
    .where(and(eq(invoices.id, invoice.id), eq(invoices.orderId, orderId)))
}
