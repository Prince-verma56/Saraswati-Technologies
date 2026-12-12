import { NextResponse } from "next/server"
import { and, desc, eq, lt } from "drizzle-orm"
import { connection } from "next/server"
import { authorizeRequest } from "@/lib/server/auth/guards"
import { getDb } from "@/lib/server/db/client"
import { analyticsEvents } from "@/lib/server/db/schema"
import { ingestionPulse } from "@/lib/server/analytics/diagnostics"
import { liveSnapshot } from "@/lib/server/analytics/live"

/**
 * The live activity feed, polled by the admin dashboard.
 *
 * ## Why polling rather than a socket
 *
 * A socket server would have to run always, for a panel somebody opens
 * occasionally. Five seconds is finer-grained than the data — presence expires
 * on a 90-second TTL — and this is a single indexed query over a table the
 * dashboard already reads.
 *
 * ## What it will not return
 *
 * Administrator-only, checked on the server. The rows carry an anonymous
 * session reference truncated to eight characters, an action, a page and a
 * time. No name, no e-mail, no phone number, no customer identity, no IP —
 * none of which is in the table to begin with.
 */

const MAX_ROWS = 40

export async function GET(request: Request): Promise<NextResponse> {
  await connection()

  // Same-origin plus permission, both checked on the server. The feed is for
  // administrators, and `authorizeRequest` is the project's existing guard.
  const guard = await authorizeRequest(request, "analytics.view")
  if (guard.response) return guard.response as NextResponse

  const url = new URL(request.url)
  const before = url.searchParams.get("before")
  const traffic = url.searchParams.get("traffic")
  // The feed shows the same traffic class the page's cards are counting.
  // Showing everything here while the cards counted only real visitors made
  // the two disagree on screen, which reads as a bug in the tracking rather
  // than as a filter doing its job.
  const classification = traffic === "internal" || traffic === "bot" || traffic === "visitor" ? traffic : null
  const db = getDb()

  const rows = await db
    .select({
      id: analyticsEvents.id,
      type: analyticsEvents.type,
      sessionId: analyticsEvents.sessionId,
      path: analyticsEvents.path,
      targetId: analyticsEvents.targetId,
      label: analyticsEvents.label,
      engagedMs: analyticsEvents.engagedMs,
      classification: analyticsEvents.classification,
      isDemo: analyticsEvents.isDemo,
      occurredAt: analyticsEvents.occurredAt,
    })
    .from(analyticsEvents)
    .where(
      and(
        before ? lt(analyticsEvents.occurredAt, new Date(before)) : undefined,
        classification ? eq(analyticsEvents.classification, classification) : undefined
      )
    )
    .orderBy(desc(analyticsEvents.occurredAt))
    .limit(MAX_ROWS)

  const [pulse, live] = await Promise.all([ingestionPulse(), liveSnapshot()])

  return NextResponse.json(
    {
      events: rows.map((row) => ({
        id: row.id,
        type: row.type,
        // Eight characters is enough to follow one visitor down the feed and
        // far too few to be an identifier for anything else.
        session: row.sessionId ? `${row.sessionId.slice(0, 8)}…` : "server",
        path: row.path,
        targetId: row.targetId,
        label: row.label,
        engagedMs: row.engagedMs,
        classification: row.classification,
        isDemo: row.isDemo,
        at: row.occurredAt.toISOString(),
      })),
      pulse: {
        lastEventAt: pulse.lastEventAt?.toISOString() ?? null,
        lastMinute: pulse.lastMinute,
        healthy: pulse.healthy,
      },
      live: { active: live.active, available: live.available },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}
