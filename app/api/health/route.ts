import { connection } from "next/server"
import { NextResponse } from "next/server"

/**
 * Liveness: is this process running and able to answer?
 *
 * ## Why it touches nothing
 *
 * Liveness and readiness answer different questions, and conflating them is
 * how a brief database blip turns into a restart loop. A liveness probe that
 * queries PostgreSQL reports "dead" when the database is merely busy, the
 * platform kills a perfectly healthy process, and the restart adds load to the
 * thing that was already struggling.
 *
 * So this checks nothing. Answering at all is the answer. For "can it serve
 * traffic?", see `/api/health/ready`.
 *
 * It is public on purpose — a load balancer cannot authenticate — and
 * therefore says nothing a stranger should not know.
 */
export async function GET(): Promise<NextResponse> {
  // Measured per request, never prerendered.
  //
  // With Cache Components a GET handler that touches no runtime API is
  // prerendered at build time, so this would serve a static 200 with a
  // build-time uptime from the CDN, without the process being consulted at
  // all. A liveness probe that answers while the process is wedged is worse
  // than no probe: it actively hides the outage. `connection()` is what makes
  // the handler wait for a real request.
  await connection()

  return NextResponse.json(
    { status: "ok", uptimeSeconds: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } }
  )
}
