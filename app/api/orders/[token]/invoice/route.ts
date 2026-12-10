import { NextResponse } from "next/server"
import { renderInvoice } from "@/lib/server/services/invoice-service"
import { readOrderByToken } from "@/lib/server/services/order-service"

/**
 * The invoice PDF for an order.
 *
 * The access token is the authorisation: it is a 32-character random value
 * that only the customer and their e-mail have, and it identifies exactly one
 * order. There is no account to log into — checkout is guest-only — so the
 * link in the confirmation e-mail has to carry the right to read the document.
 *
 * The document is rendered from the invoice's frozen snapshot on each request
 * rather than read from a file, so it cannot go missing and cannot drift as
 * the company's settings change.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const { token } = await params

  const found = await readOrderByToken(token)
  // The same answer for a wrong token and a real order with no invoice: a
  // distinguishable response would turn this into an order-existence oracle.
  if (!found) return NextResponse.json({ error: "Not found." }, { status: 404 })

  const invoice = await renderInvoice(found.order.id)
  if (!invoice) {
    return NextResponse.json({ error: "No invoice has been issued for this order yet." }, { status: 404 })
  }

  return new NextResponse(Buffer.from(invoice.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.filename}"`,
      // A token in a URL must not be cached by anything shared.
      "Cache-Control": "private, no-store",
    },
  })
}
