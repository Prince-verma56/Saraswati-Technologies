import "server-only"
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"

/**
 * Renders an invoice as an A4 PDF.
 *
 * Two kinds, and the difference is not cosmetic:
 *
 *  - `tax_invoice` — issued only against a verified payment.
 *  - `demo` — a rehearsal. It carries a diagonal watermark, a banner, and the
 *    words "NOT A TAX INVOICE" in its title, and it omits bank details. It
 *    must be impossible to mistake for the real thing at a glance, because
 *    somebody will eventually see one out of context.
 *
 * Everything rendered comes from the caller's snapshot, which is frozen on the
 * order. Nothing is read from live settings here, so re-rendering an old
 * invoice cannot pick up today's address or tax rate.
 */

export interface InvoiceParty {
  name: string
  addressLines: string[]
  gstin?: string
  pan?: string
  email?: string
  phone?: string
}

export interface InvoiceLine {
  description: string
  /** Shown as separate values, never as a fused string. */
  durationLabel?: string
  userLabel?: string
  instances: number
  sacCode?: string
  unitAmount: number
  lineTotal: number
}

export interface InvoiceTaxLine {
  label: string
  ratePercent: number
  amount: number
}

export interface InvoiceSnapshot {
  kind: "tax_invoice" | "demo"
  /**
   * Overrides the document's own title. A zero-value order is a demo document
   * but is not a rehearsal of a payment — it is a real order that cost
   * nothing — so it says "DEMO ORDER SUMMARY" rather than implying a
   * simulated transaction took place.
   */
  documentTitle?: string
  invoiceNumber: string
  invoiceDate: string
  orderNumber: string
  placeOfSupply: string
  paymentStatus: string
  paymentReference: string
  seller: InvoiceParty
  buyer: InvoiceParty
  lines: InvoiceLine[]
  subtotal: number
  discount: number
  taxableValue: number
  taxLines: InvoiceTaxLine[]
  total: number
  amountInWords: string
  currencySymbol: string
  notes: string[]
}

const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 40
const INK = rgb(0.043, 0.106, 0.239)
const BODY = rgb(0.267, 0.314, 0.42)
const MUTED = rgb(0.478, 0.525, 0.631)
const LINE = rgb(0.875, 0.906, 0.965)
const ACCENT = rgb(0.129, 0.565, 0.961)
const DEMO = rgb(0.85, 0.33, 0.12)

/** Rupee glyphs are absent from the PDF standard fonts, so amounts use "Rs." */
function money(symbol: string, amount: number): string {
  const formatted = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount)
  return `${symbol} ${formatted}`
}

interface Ctx {
  page: PDFPage
  font: PDFFont
  bold: PDFFont
  y: number
}

function text(ctx: Ctx, value: string, x: number, size: number, options: { bold?: boolean; color?: ReturnType<typeof rgb>; y?: number } = {}) {
  ctx.page.drawText(value, {
    x,
    y: options.y ?? ctx.y,
    size,
    font: options.bold ? ctx.bold : ctx.font,
    color: options.color ?? BODY,
  })
}

function rightText(ctx: Ctx, value: string, right: number, size: number, options: { bold?: boolean; color?: ReturnType<typeof rgb>; y?: number } = {}) {
  const font = options.bold ? ctx.bold : ctx.font
  const width = font.widthOfTextAtSize(value, size)
  text(ctx, value, right - width, size, options)
}

function hr(ctx: Ctx, y: number, color = LINE) {
  ctx.page.drawLine({
    start: { x: MARGIN, y },
    end: { x: A4.width - MARGIN, y },
    thickness: 0.75,
    color,
  })
}

/** Wraps to the given width, so a long address never runs off the page. */
function wrap(font: PDFFont, value: string, size: number, maxWidth: number): string[] {
  const words = value.split(/\s+/)
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

export async function renderInvoicePdf(snapshot: InvoiceSnapshot): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([A4.width, A4.height])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const ctx: Ctx = { page, font, bold, y: A4.height - MARGIN }
  const isDemo = snapshot.kind === "demo"
  const right = A4.width - MARGIN

  // ── Watermark, drawn first so everything else sits over it ──────────────
  if (isDemo) {
    page.drawText("DEMO - NOT A TAX INVOICE", {
      x: 48,
      y: 300,
      size: 38,
      font: bold,
      color: DEMO,
      rotate: { type: "degrees", angle: 32 } as never,
      opacity: 0.12,
    })
  }

  // ── Title ───────────────────────────────────────────────────────────────
  text(ctx, snapshot.documentTitle ?? (isDemo ? "DEMO DOCUMENT" : "TAX INVOICE"), MARGIN, 15, {
    bold: true,
    color: isDemo ? DEMO : INK,
  })
  rightText(ctx, "SAP Online Server Access", right, 10, { color: MUTED })
  ctx.y -= 16

  if (isDemo) {
    page.drawRectangle({
      x: MARGIN,
      y: ctx.y - 30,
      width: A4.width - MARGIN * 2,
      height: 34,
      color: rgb(1, 0.969, 0.902),
      borderColor: rgb(0.941, 0.851, 0.659),
      borderWidth: 0.75,
    })
    text(ctx, "NOT A TAX INVOICE - NO PAYMENT RECEIVED", MARGIN + 10, 10, { bold: true, color: DEMO, y: ctx.y - 12 })
    text(ctx, "Generated from a simulated transaction for testing. It has no accounting validity.", MARGIN + 10, 8.5, {
      color: rgb(0.478, 0.361, 0.09),
      y: ctx.y - 24,
    })
    ctx.y -= 42
  } else {
    ctx.y -= 6
  }

  // ── Seller / document meta ──────────────────────────────────────────────
  hr(ctx, ctx.y)
  ctx.y -= 16
  // Wide enough that a long value (a payment status, say) cannot run back
  // into its own label.
  const metaX = A4.width - MARGIN - 230

  text(ctx, snapshot.seller.name, MARGIN, 13, { bold: true, color: isDemo ? DEMO : ACCENT })
  let sellerY = ctx.y - 14
  for (const line of snapshot.seller.addressLines.flatMap((l) => wrap(font, l, 8.5, 300))) {
    text(ctx, line, MARGIN, 8.5, { color: BODY, y: sellerY })
    sellerY -= 11
  }
  if (snapshot.seller.gstin) {
    text(ctx, `GSTIN: ${snapshot.seller.gstin}`, MARGIN, 8.5, { bold: true, color: INK, y: sellerY })
    sellerY -= 11
  }
  if (snapshot.seller.pan) {
    text(ctx, `PAN: ${snapshot.seller.pan}`, MARGIN, 8.5, { color: BODY, y: sellerY })
    sellerY -= 11
  }
  if (snapshot.seller.email) {
    text(ctx, snapshot.seller.email, MARGIN, 8.5, { color: BODY, y: sellerY })
    sellerY -= 11
  }

  let metaY = ctx.y
  const meta: [string, string][] = [
    [isDemo ? "Demo document no." : "Invoice no.", snapshot.invoiceNumber],
    ["Date", snapshot.invoiceDate],
    ["Order", snapshot.orderNumber],
    ["Place of supply", snapshot.placeOfSupply],
    ["Payment", snapshot.paymentStatus],
  ]
  for (const [label, value] of meta) {
    text(ctx, label, metaX, 8, { color: MUTED, y: metaY })
    // A value too wide for its column drops onto its own line rather than
    // overprinting the label beside it.
    const valueWidth = bold.widthOfTextAtSize(value, 9)
    const labelWidth = font.widthOfTextAtSize(label, 8)
    if (valueWidth > right - metaX - labelWidth - 12) {
      metaY -= 11
      rightText(ctx, value, right, 9, { bold: true, color: INK, y: metaY })
    } else {
      rightText(ctx, value, right, 9, { bold: true, color: INK, y: metaY })
    }
    metaY -= 13
  }

  ctx.y = Math.min(sellerY, metaY) - 10
  hr(ctx, ctx.y)
  ctx.y -= 16

  // ── Buyer ───────────────────────────────────────────────────────────────
  text(ctx, "BILL TO", MARGIN, 8, { bold: true, color: MUTED })
  ctx.y -= 14
  text(ctx, snapshot.buyer.name, MARGIN, 11, { bold: true, color: INK })
  ctx.y -= 13
  for (const line of snapshot.buyer.addressLines.flatMap((l) => wrap(font, l, 8.5, 320))) {
    text(ctx, line, MARGIN, 8.5, { color: BODY })
    ctx.y -= 11
  }
  if (snapshot.buyer.gstin) {
    text(ctx, `GSTIN: ${snapshot.buyer.gstin}`, MARGIN, 8.5, { color: BODY })
    ctx.y -= 11
  }
  if (snapshot.buyer.email) {
    text(ctx, snapshot.buyer.email, MARGIN, 8.5, { color: BODY })
    ctx.y -= 11
  }
  ctx.y -= 8

  // ── Lines ───────────────────────────────────────────────────────────────
  const columns = { desc: MARGIN, sac: 300, qty: 350, rate: 420, amount: right }
  page.drawRectangle({
    x: MARGIN,
    y: ctx.y - 4,
    width: A4.width - MARGIN * 2,
    height: 20,
    color: rgb(0.957, 0.969, 0.992),
  })
  const headerY = ctx.y + 2
  text(ctx, "DESCRIPTION", columns.desc + 6, 8, { bold: true, color: MUTED, y: headerY })
  text(ctx, "SAC", columns.sac, 8, { bold: true, color: MUTED, y: headerY })
  text(ctx, "QTY", columns.qty, 8, { bold: true, color: MUTED, y: headerY })
  rightText(ctx, "RATE", columns.rate + 50, 8, { bold: true, color: MUTED, y: headerY })
  rightText(ctx, "AMOUNT", columns.amount - 6, 8, { bold: true, color: MUTED, y: headerY })
  ctx.y -= 24

  for (const line of snapshot.lines) {
    text(ctx, line.description, columns.desc + 6, 9.5, { bold: true, color: INK })
    text(ctx, line.sacCode ?? "", columns.sac, 9, { color: BODY })
    text(ctx, String(line.instances), columns.qty, 9, { color: BODY })
    rightText(ctx, money(snapshot.currencySymbol, line.unitAmount), columns.rate + 50, 9, { color: BODY })
    rightText(ctx, money(snapshot.currencySymbol, line.lineTotal), columns.amount - 6, 9.5, { bold: true, color: INK })
    ctx.y -= 12

    // Duration and user count are shown as separate values, which is how they
    // are now stored and how a customer chose them.
    const facets = [
      line.durationLabel ? `Access duration: ${line.durationLabel}` : "",
      line.userLabel ? `Users: ${line.userLabel}` : "",
      line.instances > 1 ? `Instances: ${line.instances}` : "",
    ].filter(Boolean)
    if (facets.length > 0) {
      text(ctx, facets.join("   ·   "), columns.desc + 6, 8, { color: MUTED })
      ctx.y -= 11
    }
    ctx.y -= 4
    hr(ctx, ctx.y + 4)
    ctx.y -= 8
  }

  // ── Totals ──────────────────────────────────────────────────────────────
  ctx.y -= 4
  const totalsLeft = 330
  const totalRow = (label: string, value: string, options: { bold?: boolean; color?: ReturnType<typeof rgb> } = {}) => {
    text(ctx, label, totalsLeft, options.bold ? 10 : 9, { color: options.bold ? INK : MUTED, bold: options.bold })
    rightText(ctx, value, right, options.bold ? 11 : 9, { bold: options.bold, color: options.color ?? (options.bold ? INK : BODY) })
    ctx.y -= options.bold ? 16 : 13
  }

  totalRow("Subtotal", money(snapshot.currencySymbol, snapshot.subtotal))
  if (snapshot.discount > 0) totalRow("Discount", `- ${money(snapshot.currencySymbol, snapshot.discount)}`)
  totalRow("Taxable value", money(snapshot.currencySymbol, snapshot.taxableValue))
  for (const tax of snapshot.taxLines) {
    totalRow(`${tax.label} @ ${tax.ratePercent}%`, money(snapshot.currencySymbol, tax.amount))
  }
  hr(ctx, ctx.y + 6)
  ctx.y -= 6
  totalRow(isDemo ? "Demo total" : "Total payable", money(snapshot.currencySymbol, snapshot.total), {
    bold: true,
    color: isDemo ? DEMO : INK,
  })

  text(ctx, "Amount in words", MARGIN, 8, { color: MUTED })
  ctx.y -= 12
  for (const line of wrap(font, snapshot.amountInWords, 9, 250)) {
    text(ctx, line, MARGIN, 9, { color: INK, bold: true })
    ctx.y -= 12
  }
  ctx.y -= 10

  // ── Notes and payment reference ─────────────────────────────────────────
  hr(ctx, ctx.y)
  ctx.y -= 14
  if (snapshot.paymentReference) {
    text(ctx, `Payment reference: ${snapshot.paymentReference}`, MARGIN, 8.5, { color: BODY })
    ctx.y -= 13
  }
  for (const note of snapshot.notes.flatMap((n) => wrap(font, n, 8, A4.width - MARGIN * 2 - 160))) {
    text(ctx, note, MARGIN, 8, { color: MUTED })
    ctx.y -= 10
  }

  // Signatory block, bottom right.
  text(ctx, `For ${snapshot.seller.name}`, metaX, 8.5, { color: BODY, y: 110 })
  hr({ ...ctx, y: 96 }, 96)
  page.drawLine({ start: { x: metaX, y: 96 }, end: { x: right, y: 96 }, thickness: 0.75, color: LINE })
  text(ctx, "Authorised signatory", metaX, 8, { color: MUTED, y: 84 })

  if (isDemo) {
    text(ctx, "DEMO DOCUMENT - NOT A TAX INVOICE - NO PAYMENT RECEIVED", MARGIN, 8.5, { bold: true, color: DEMO, y: 56 })
  }

  return pdf.save()
}
