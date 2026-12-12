import { NextResponse } from "next/server"
import { readinessSnapshot } from "@/lib/server/services/readiness-probe"

/**
 * Readiness: can this instance safely serve traffic?
 *
 * ## What counts as ready, and what does not
 *
 * **PostgreSQL is required.** It is the source of truth; without it the site
 * can serve built-in content but cannot take an order, sign anybody in, or
 * price anything. An instance in that state should not receive traffic, so a
 * failed database check answers `503`.
 *
 * **Redis is not required.** Every path that uses it has a PostgreSQL
 * fallback: caches read through to the database, and rate limiting falls back
 * to a database counter that fails closed rather than open. Losing Redis makes
 * the site slower, not wrong. Reporting `503` for it would take healthy
 * instances out of rotation over a cache — so it is reported as `degraded`
 * and the instance stays in service.
 *
 * That is a policy, not an accident, and it is the whole reason this endpoint
 * is separate from liveness.
 *
 * ## What it does not say
 *
 * Words, never error text. A stranger learns whether the site is up, which
 * they could tell by loading it; they do not learn a hostname, a driver
 * version, or why something failed. The detail lives behind
 * `infrastructure.view` on the admin System Health page.
 */
export async function GET(): Promise<NextResponse> {
  const snapshot = await readinessSnapshot()

  return NextResponse.json(
    {
      status: snapshot.ready ? "ready" : "not_ready",
      database: snapshot.database,
      cache: snapshot.cache,
      checkedAt: snapshot.checkedAt.toISOString(),
    },
    {
      status: snapshot.ready ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  )
}
