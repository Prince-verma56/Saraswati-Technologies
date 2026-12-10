import { NextResponse } from "next/server"
import { processWebhook } from "@/lib/server/services/payment-service"

/**
 * Razorpay's callback.
 *
 * ## Why the raw text, and not the parsed JSON
 *
 * The signature is an HMAC over the exact bytes Razorpay sent. Parsing and
 * re-serialising changes key order and whitespace, so a re-encoded body never
 * verifies — a mistake that looks like "webhooks are broken" and is usually
 * fixed by disabling verification, which is how a forged callback ends up
 * marking an order paid. `request.text()` is deliberate and load-bearing.
 *
 * ## Why it always answers 200
 *
 * A non-2xx makes Razorpay retry, and the events worth retrying are the ones
 * we failed to *store*. An event we stored and decided not to act on — a
 * duplicate, an unverified signature, one about an order we do not know — is
 * handled, and asking for it again would only produce the same answer. The
 * body says which happened, so the dashboard's delivery log stays truthful.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text()

  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value
  })

  try {
    const result = await processWebhook({ provider: "razorpay", rawBody, headers })
    return NextResponse.json({ received: true, ...result })
  } catch (error) {
    // Nothing from the payload is echoed: it carries customer detail.
    console.error("[webhook:razorpay] failed:", error instanceof Error ? error.message : "unknown error")
    // A storage failure is worth a retry, so this one is not 200.
    return NextResponse.json({ received: false }, { status: 500 })
  }
}

/** A browser reaching this is a misconfiguration, not an attack. Say so plainly. */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ error: "This endpoint accepts POST callbacks from Razorpay only." }, { status: 405 })
}
