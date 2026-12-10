import { NextResponse } from "next/server"
import { processWebhook } from "@/lib/server/services/payment-service"

/**
 * PayPal's callback.
 *
 * PayPal does not sign with a shared secret: verification means posting the
 * transmission headers and the event back to PayPal, which answers SUCCESS or
 * FAILURE. That makes verification a network call, so being unable to reach
 * PayPal means "not verified" — never "assume it is genuine".
 *
 * The event is stored either way, under its own id. `CHECKOUT.ORDER.APPROVED`
 * arrives here and is deliberately not acted on: approval is not payment, and
 * only a completed capture moves an order.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text()

  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value
  })

  try {
    const result = await processWebhook({ provider: "paypal", rawBody, headers })
    return NextResponse.json({ received: true, ...result })
  } catch (error) {
    console.error("[webhook:paypal] failed:", error instanceof Error ? error.message : "unknown error")
    return NextResponse.json({ received: false }, { status: 500 })
  }
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ error: "This endpoint accepts POST callbacks from PayPal only." }, { status: 405 })
}
