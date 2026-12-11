import "server-only"
import { formatRupees } from "@/lib/pricing/format"
import type { InvoiceSnapshot } from "../invoice/pdf"
import { emailImageUrl } from "./brand"
import type { EmailContent } from "./service"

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
const DEMO_REQUEST_NUMBER = "ST-REQ-DEMO-0042"
const DEMO_INVOICE_NUMBER = "DEMO/2026-27/0042"
const DEMO_TOKEN = "demo-access-token"

/**
 * Three systems with genuinely different shapes — a large single instance, a
 * multi-instance line, and a long-term single user — so a layout that only
 * works for one neat row is caught by the rehearsal rather than by a customer.
 */
const LINES = [
  {
    description: "SAP S/4HANA 2025 with Fiori (FAA)",
    durationLabel: "1 Month",
    userLabel: "50 Users",
    instances: 1,
    sacCode: "998315",
    unitAmount: 177_000,
    lineTotal: 177_000,
    image: "/images/generated/products/sap-s4hana.png",
    category: "Cloud Server · Dedicated",
    blurb: "S/4HANA environment with Fiori front-end access.",
  },
  {
    description: "SAP ECC 6.0 EHP8 IDES",
    durationLabel: "3 Months",
    userLabel: "1 User",
    instances: 2,
    sacCode: "998315",
    unitAmount: 3_540,
    lineTotal: 7_080,
    image: "/images/generated/products/sap-ecc.png",
    category: "Cloud Server · Shared",
    blurb: "IDES training and practice environment.",
  },
  {
    description: "SAP BTP",
    durationLabel: "12 Months",
    userLabel: "5 Users",
    instances: 1,
    sacCode: "998315",
    unitAmount: 11_800,
    lineTotal: 11_800,
    image: "/images/generated/products/sap-btp.png",
    category: "Cloud Server · Platform",
    blurb: "Business Technology Platform access for extension development.",
  },
]

const SUBTOTAL = LINES.reduce((sum, line) => sum + line.lineTotal, 0)
/** The published prices include GST at 18%, as the company's own store states. */
const TAXABLE = Math.round(SUBTOTAL / 1.18)
const TAX_TOTAL = SUBTOTAL - TAXABLE

export const DEMO_PRODUCT_SUMMARY = LINES.map(
  (line) => `${line.description} — ${line.durationLabel} · ${line.userLabel} · ${line.instances} instance${line.instances === 1 ? "" : "s"}`
).join("; ")

/**
 * The demo order as the design system renders it: a card per system with its
 * configuration shown as separate chips, then the pricing summary.
 *
 * Product thumbnails are linked only when the configured origin is publicly
 * reachable; against a development `localhost` the renderer draws its branded
 * fallback tile instead of a broken image.
 */
export function demoOrderContent(options: { showPaymentStatus?: boolean } = {}): EmailContent {
  return {
    meta: [
      { label: "Order reference", value: DEMO_ORDER_NUMBER },
      { label: "Order date", value: today() },
      { label: "Customer", value: "Demo Customer · demo.customer@example.com" },
      ...(options.showPaymentStatus
        ? [{ label: "Payment status", value: "Paid — simulated, no money moved" }]
        : [{ label: "Place of supply", value: "Rajasthan (08)" }]),
    ],
    products: LINES.map((line) => ({
      title: line.description,
      description: line.blurb,
      category: line.category,
      imageUrl: emailImageUrl(line.image),
      chips: [
        { label: "Access duration", value: line.durationLabel },
        { label: "Users", value: line.userLabel },
        { label: "Instances", value: String(line.instances) },
      ],
      lineTotal: formatRupees(line.lineTotal),
    })),
    summary: {
      lines: [
        { label: "Subtotal", value: formatRupees(SUBTOTAL) },
        { label: "Taxable value", value: formatRupees(TAXABLE) },
        // One combined line, matching the business's own presentation setting.
        { label: "GST @ 18%", value: formatRupees(TAX_TOTAL) },
      ],
      total: {
        label: "Total",
        value: formatRupees(SUBTOTAL),
        note: "Listed prices include GST at 18%.",
      },
    },
  }
}

/**
 * The demo SAP environment request, shaped exactly as `notifyRequisition`
 * builds a real one — contact detail in the facts grid, no payment status,
 * and a listed total that is explicitly not a charge.
 *
 * Kept faithful on purpose: a preview that shows order fields for a request
 * would hide the one mistake this message must never make, which is reading
 * like a completed purchase.
 */
export function demoRequestContent(options: { forTeam?: boolean } = {}): EmailContent {
  const order = demoOrderContent()
  return {
    meta: options.forTeam
      ? [
          { label: "Request reference", value: DEMO_REQUEST_NUMBER },
          { label: "Submitted", value: today() },
          { label: "Customer", value: "Demo Customer" },
          { label: "Company", value: "Sample Buyer Pvt Ltd" },
          { label: "E-mail", value: "demo.customer@example.com" },
          { label: "Phone", value: "+91 98765 43210" },
          { label: "Country and state", value: "Rajasthan, India" },
          { label: "Requested service", value: `SAP environment · ${LINES.length} systems` },
        ]
      : [
          { label: "Your reference", value: DEMO_REQUEST_NUMBER },
          { label: "Submitted", value: today() },
        ],
    products: order.products,
    summary: {
      lines: [{ label: "Systems requested", value: String(LINES.length) }],
      total: {
        label: "Listed total",
        value: formatRupees(SUBTOTAL),
        note: "Listed prices include GST at 18%. Nothing has been charged.",
      },
    },
  }
}

/**
 * The right sample content for a template: a request looks like a request and
 * an order looks like an order. One chooser, used by the admin preview, the
 * file preview and the demo runner, so all three show the same thing.
 */
export function demoContentFor(template: { key: string; showsOrder?: boolean }): EmailContent | undefined {
  if (!template.showsOrder) return undefined
  if (template.key.startsWith("requisition")) return demoRequestContent({ forTeam: template.key.endsWith("_admin") })
  return demoOrderContent({
    showPaymentStatus: template.key.startsWith("payment") || template.key === "invoice_issued",
  })
}

function today(): string {
  return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
}

/** Values for the {{placeholders}} in every template. */
export function demoPlaceholders(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    customer_name: "Demo Customer",
    customer_email: "demo.customer@example.com",
    reference: DEMO_REQUEST_NUMBER,
    interest: "SAP S/4HANA hosting",
    order_number: DEMO_ORDER_NUMBER,
    order_token: DEMO_TOKEN,
    order_date: today(),
    order_total: formatRupees(SUBTOTAL),
    order_status: "Paid (simulated)",
    product_summary: DEMO_PRODUCT_SUMMARY,
    payment_mode: "Demo — no payment taken",
    payment_reference: "demo_pay_000000000000042",
    failure_reason: "The bank declined the transaction. This is a simulated failure.",
    status_note: "Your environment is being prepared. We will send access details shortly.",
    invoice_number: DEMO_INVOICE_NUMBER,
    invoice_date: today(),
    customer_phone: "+91 98765 43210",
    customer_company: "Sample Buyer Pvt Ltd",
    customer_location: "Jaipur, Rajasthan, India",
    submitted_at: today(),
    action_url: "https://example.com/demo-link-not-valid",
    expires_in: "30 minutes",
    document_number: DEMO_INVOICE_NUMBER,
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
    taxLines: [{ label: "GST", ratePercent: 18, amount: TAX_TOTAL }],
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
