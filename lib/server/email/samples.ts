import "server-only"
import { formatRupees } from "@/lib/pricing/format"
import type { InvoiceSnapshot } from "../invoice/pdf"

/**
 * Sample data for the e-mail test runner.
 *
 * Deliberately obvious as a rehearsal: the customer is "Demo Customer" at an
 * `example.com` address and the references are prefixed `DEMO`. No real client
 * name, no real order and no plausible-looking invoice number appears here,
 * because a test message can end up forwarded to someone who did not know it
 * was a test.
 *
 * The products, prices and GST rate are the business's real published figures,
 * so the layout is exercised against amounts of the right shape.
 */

const DEMO_ORDER_NUMBER = "ST-DEMO-000042"
const DEMO_INVOICE_NUMBER = "DEMO/2026-27/0042"
const DEMO_TOKEN = "demo-access-token"

/** 1 Month x 50 Users on a dedicated server, plus a single-user 3-month line. */
const LINES = [
  {
    description: "SAP S/4HANA 2025 with Fiori (FAA)",
    durationLabel: "1 Month",
    userLabel: "50 Users",
    instances: 1,
    sacCode: "998315",
    unitAmount: 177_000,
    lineTotal: 177_000,
  },
  {
    description: "SAP ECC 6.0 EHP8 IDES",
    durationLabel: "3 Months",
    userLabel: "1 User",
    instances: 2,
    sacCode: "998315",
    unitAmount: 3_540,
    lineTotal: 7_080,
  },
]

const SUBTOTAL = LINES.reduce((sum, line) => sum + line.lineTotal, 0)
/** The published prices include GST at 18%, as the company's own store states. */
const TAXABLE = Math.round(SUBTOTAL / 1.18)
const TAX_TOTAL = SUBTOTAL - TAXABLE
const HALF = Math.round(TAX_TOTAL / 2)

export const DEMO_PRODUCT_SUMMARY =
  "SAP S/4HANA 2025 with Fiori (FAA) — 1 Month · 50 Users · 1 instance; SAP ECC 6.0 EHP8 IDES — 3 Months · 1 User · 2 instances"

/** Rows rendered as the detail table under the message body. */
export const DEMO_ORDER_ROWS = [
  { label: "SAP S/4HANA 2025 with Fiori (FAA)", value: formatRupees(177_000) },
  { label: "    Access duration", value: "1 Month" },
  { label: "    Users", value: "50 Users" },
  { label: "    Instances", value: "1" },
  { label: "SAP ECC 6.0 EHP8 IDES", value: formatRupees(7_080) },
  { label: "    Access duration", value: "3 Months" },
  { label: "    Users", value: "1 User" },
  { label: "    Instances", value: "2" },
  { label: "Taxable value", value: formatRupees(TAXABLE) },
  { label: "CGST @ 9%", value: formatRupees(HALF) },
  { label: "SGST @ 9%", value: formatRupees(TAX_TOTAL - HALF) },
  { label: "Total", value: formatRupees(SUBTOTAL) },
]

/** Values for the {{placeholders}} in every template. */
export function demoPlaceholders(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    customer_name: "Demo Customer",
    customer_email: "demo.customer@example.com",
    reference: "ST-DEMO-000042",
    interest: "SAP S/4HANA hosting",
    order_number: DEMO_ORDER_NUMBER,
    order_token: DEMO_TOKEN,
    order_date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
    order_total: formatRupees(SUBTOTAL),
    order_status: "Paid (simulated)",
    product_summary: DEMO_PRODUCT_SUMMARY,
    payment_mode: "Demo — no payment taken",
    payment_reference: "demo_pay_000000000000042",
    failure_reason: "The bank declined the transaction. This is a simulated failure.",
    status_note: "Your environment is being prepared. We will send access details shortly.",
    invoice_number: DEMO_INVOICE_NUMBER,
    invoice_date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
    action_url: "https://example.com/demo-link-not-valid",
    ...overrides,
  }
}

/**
 * The snapshot the demo PDF is rendered from.
 *
 * Seller details are passed in by the caller from verified settings — nothing
 * about the company is invented here.
 */
export function demoInvoiceSnapshot(seller: InvoiceSnapshot["seller"]): InvoiceSnapshot {
  return {
    kind: "demo",
    invoiceNumber: DEMO_INVOICE_NUMBER,
    invoiceDate: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
    orderNumber: DEMO_ORDER_NUMBER,
    placeOfSupply: "Rajasthan (08)",
    paymentStatus: "Simulated - unpaid",
    paymentReference: "demo_pay_000000000000042",
    seller,
    buyer: {
      name: "Demo Customer",
      addressLines: ["Sample Buyer Pvt Ltd", "221B Example Street", "Jaipur, Rajasthan 302001"],
      email: "demo.customer@example.com",
    },
    lines: LINES,
    subtotal: SUBTOTAL,
    discount: 0,
    taxableValue: TAXABLE,
    taxLines: [
      { label: "CGST", ratePercent: 9, amount: HALF },
      { label: "SGST", ratePercent: 9, amount: TAX_TOTAL - HALF },
    ],
    total: SUBTOTAL,
    amountInWords: amountInWords(SUBTOTAL),
    currencySymbol: "Rs.",
    notes: [
      "This document was produced by a simulated transaction for testing purposes.",
      "It is not a tax invoice, no payment was received, and it has no accounting validity.",
      "Bank details are deliberately omitted from demo documents.",
    ],
  }
}

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
]
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

function underHundred(value: number): string {
  if (value < 20) return ONES[value]
  const tens = TENS[Math.floor(value / 10)]
  const ones = ONES[value % 10]
  return ones ? `${tens} ${ones}` : tens
}

/** Indian numbering, as a GST invoice states it. */
export function amountInWords(amount: number): string {
  if (amount === 0) return "Zero Rupees"
  const parts: string[] = []
  const crore = Math.floor(amount / 10_000_000)
  const lakh = Math.floor((amount % 10_000_000) / 100_000)
  const thousand = Math.floor((amount % 100_000) / 1_000)
  const hundred = Math.floor((amount % 1_000) / 100)
  const rest = amount % 100

  if (crore) parts.push(`${underHundred(crore)} Crore`)
  if (lakh) parts.push(`${underHundred(lakh)} Lakh`)
  if (thousand) parts.push(`${underHundred(thousand)} Thousand`)
  if (hundred) parts.push(`${ONES[hundred]} Hundred`)
  if (rest) parts.push(underHundred(rest))
  return `${parts.join(" ")} Rupees`
}
