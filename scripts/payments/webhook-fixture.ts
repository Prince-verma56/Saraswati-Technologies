/**
 * Posts controlled webhook fixtures at a running endpoint, and reports what
 * the application did with them.
 *
 * Run: npm run payments:webhook-fixture
 *      npm run payments:webhook-fixture -- --url https://<share>.share.zrok.io
 *
 * ## What this proves, and what it cannot
 *
 * It proves the parts that are ours: that the route is reachable, that the raw
 * body survives to the signature check, that a correct signature is accepted
 * and a wrong or tampered one is not, that a replay is dropped, and that every
 * delivery leaves exactly one row behind. Pointed at a tunnel, it proves the
 * tunnel reaches the route — which is the thing worth knowing before handing
 * the URL to a gateway.
 *
 * It cannot prove that Razorpay or PayPal will accept the URL, or that their
 * own signatures verify. Only a real delivery shows that, which is why the
 * checkout treats a webhook as unproven until one arrives.
 *
 * No payment, capture or refund is created. The fixtures name a provider order
 * that does not exist, so the application stores each event and then reports
 * `unknown_order` — which is the correct answer, and the one that lets this
 * run against a live endpoint without touching anybody's order.
 */
import { createHmac, randomUUID } from "node:crypto"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const args = process.argv.slice(2)
const urlFlag = args.indexOf("--url")
const BASE = (urlFlag >= 0 ? args[urlFlag + 1] : undefined) ?? process.env.APP_URL ?? "http://localhost:3000"
const ORIGIN = BASE.replace(/\/+$/, "")

const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? ""

interface Delivery {
  status: number
  body: string
  ms: number
}

async function post(path: string, rawBody: string, headers: Record<string, string>): Promise<Delivery> {
  const started = Date.now()
  const response = await fetch(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: rawBody,
    signal: AbortSignal.timeout(30_000),
  })
  const body = await response.text()
  return { status: response.status, body: body.slice(0, 400), ms: Date.now() - started }
}

function razorpayBody(eventId: string): string {
  // A real payload shape, naming an order nothing holds. Compact JSON, because
  // the signature is over these exact bytes.
  return JSON.stringify({
    entity: "event",
    account_id: "acc_fixture",
    event: "payment.captured",
    contains: ["payment"],
    payload: {
      payment: {
        entity: {
          id: `pay_FIXTURE${eventId.slice(0, 8)}`,
          entity: "payment",
          amount: 118000,
          currency: "INR",
          status: "captured",
          order_id: `order_FIXTURE${eventId.slice(0, 8)}`,
          method: "upi",
        },
      },
    },
    created_at: Math.floor(Date.now() / 1000),
  })
}

function sign(rawBody: string): string {
  return createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex")
}

function line(label: string, delivery: Delivery, expectation: string): void {
  const reason = /"reason":"([a-z_]+)"/.exec(delivery.body)?.[1] ?? "—"
  const ok = reason === expectation || (expectation === "any" && delivery.status < 500)
  console.log(
    `  [${ok ? "PASS" : "CHECK"}] ${label.padEnd(34)} ${String(delivery.status).padEnd(4)} ${reason.padEnd(16)} ${delivery.ms}ms`
  )
  if (!ok) console.log(`         expected reason "${expectation}"; body: ${delivery.body}`)
}

async function reachable(path: string): Promise<boolean> {
  try {
    const response = await fetch(`${ORIGIN}${path}`, { method: "GET", signal: AbortSignal.timeout(20_000) })
    const body = await response.text()
    const ours = response.status === 405 && body.includes("accepts POST callbacks")
    console.log(`  GET ${path} → ${response.status} ${ours ? "(the route, answering as it should)" : "(NOT this route)"}`)
    if (!ours && response.status === 404) {
      console.log("         404 means the deployed build does not carry this route.")
    }
    return ours
  } catch (error) {
    console.log(`  GET ${path} → unreachable (${error instanceof Error ? error.message : "unknown"})`)
    return false
  }
}

async function main(): Promise<void> {
  console.log(`Target: ${ORIGIN}`)
  console.log("No payment, capture or refund is created by this script.\n")

  console.log("── is the endpoint there? ──────────────────────────────────")
  const razorpayLive = await reachable("/api/webhooks/razorpay")
  const paypalLive = await reachable("/api/webhooks/paypal")

  if (!razorpayLive && !paypalLive) {
    console.log("\nNeither route answered. Nothing further can be tested against this origin.")
    process.exit(1)
  }

  if (!WEBHOOK_SECRET) {
    console.log("\nRAZORPAY_WEBHOOK_SECRET is empty, so no fixture can be signed.")
    console.log("Set it to the secret you entered in the Razorpay dashboard, restart the server, and run again.")
    process.exit(1)
  }

  console.log("\n── Razorpay: signed fixtures ───────────────────────────────")
  console.log("  result                             code reason           time")

  const eventId = randomUUID().replace(/-/g, "")
  const body = razorpayBody(eventId)
  const headers = (id: string, signature: string) => ({
    "x-razorpay-signature": signature,
    "x-razorpay-event-id": id,
  })

  const first = await post("/api/webhooks/razorpay", body, headers(`evt_fx_${eventId}`, sign(body)))
  const demoMode = first.body.includes("demo_mode")
  line("correctly signed", first, demoMode ? "demo_mode" : "unknown_order")

  if (demoMode) {
    console.log("\n  The server is in demo mode, so it records nothing and acts on nothing.")
    console.log("  That is correct — no gateway knows this installation exists — but it")
    console.log("  means signature verification is never reached. To exercise it:")
    console.log("\n    PAYMENT_MODE=test in .env.local, then restart the dev server.")
    console.log("\n  Test mode contacts a real gateway only with test credentials, and")
    console.log("  can never satisfy the live-payment switch.")
    process.exit(0)
  }

  // The same event again: the unique index on the provider event id should
  // drop it before any handler sees it.
  const replay = await post("/api/webhooks/razorpay", body, headers(`evt_fx_${eventId}`, sign(body)))
  line("the same event, delivered twice", replay, "duplicate")

  const forged = await post(
    "/api/webhooks/razorpay",
    body,
    headers(`evt_fx_forged_${eventId}`, createHmac("sha256", "not-the-secret").update(body).digest("hex"))
  )
  line("signed with the wrong secret", forged, "unverified")

  const tampered = body.replace("118000", "100")
  const tamperedDelivery = await post(
    "/api/webhooks/razorpay",
    tampered,
    headers(`evt_fx_tampered_${eventId}`, sign(body))
  )
  line("altered after it was signed", tamperedDelivery, "unverified")

  const unsigned = await post("/api/webhooks/razorpay", body, { "x-razorpay-event-id": `evt_fx_bare_${eventId}` })
  line("no signature at all", unsigned, "unverified")

  console.log("\n── PayPal ──────────────────────────────────────────────────")
  console.log("  PayPal signs nothing we can forge: verification is a call back to")
  console.log("  PayPal with the transmission headers it sent. A fixture therefore")
  console.log("  proves only that an unverifiable callback is refused, which is")
  console.log("  itself worth proving.\n")
  console.log("  result                             code reason           time")

  const paypalBody = JSON.stringify({
    id: `WH-FIXTURE-${eventId.slice(0, 12)}`,
    event_type: "PAYMENT.CAPTURE.COMPLETED",
    resource: { id: `CAPTURE-FIXTURE`, amount: { currency_code: "USD", value: "10.00" } },
  })
  const paypalDelivery = await post("/api/webhooks/paypal", paypalBody, {
    "paypal-transmission-id": "fixture",
    "paypal-transmission-time": new Date().toISOString(),
    "paypal-transmission-sig": "fixture",
    "paypal-cert-url": "https://api.paypal.com/fixture",
    "paypal-auth-algo": "SHA256withRSA",
  })
  line("unverifiable transmission", paypalDelivery, "unverified")

  console.log("\n── what was stored ─────────────────────────────────────────")
  const { getDb } = await import("@/lib/server/db/client")
  const { paymentEvents } = await import("@/lib/server/db/schema")
  const { desc } = await import("drizzle-orm")
  const rows = await getDb()
    .select({
      provider: paymentEvents.provider,
      event: paymentEvents.event,
      id: paymentEvents.providerEventId,
      verified: paymentEvents.signatureVerified,
      processed: paymentEvents.processedAt,
    })
    .from(paymentEvents)
    .orderBy(desc(paymentEvents.createdAt))
    .limit(10)

  for (const row of rows) {
    console.log(
      `  ${row.provider.padEnd(9)} ${row.event.padEnd(24)} verified=${String(row.verified).padEnd(5)} processed=${row.processed ? "yes" : "no"}  ${row.id}`
    )
  }

  const replayRows = rows.filter((row) => row.id === `evt_fx_${eventId}`)
  console.log(
    `\n  Deliveries of the replayed event stored: ${replayRows.length} (two deliveries, one row, which is the point)`
  )
}

main().catch((error) => {
  console.error("fixture run failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
