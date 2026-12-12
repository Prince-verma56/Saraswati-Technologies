import { NextResponse } from "next/server"
import { MAX_BATCH_BYTES } from "@/lib/analytics/events"
import { browserName, classifyTraffic, deviceCategory, operatingSystem } from "@/lib/server/analytics/classify"
import { ingestBatch } from "@/lib/server/analytics/ingest"
import { deploymentEnvironment, getAppUrl } from "@/lib/server/env"
import { hitRateLimit } from "@/lib/server/rate-limit"
import { RATE_LIMIT_POLICIES } from "@/lib/server/rate-limit-policies"
import { getRequestMeta } from "@/lib/server/request-context"
import { sha256 } from "@/lib/server/auth/crypto"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

/**
 * Analytics ingestion. Public by necessity, hostile-input by assumption.
 *
 * ## Why it always answers 204
 *
 * This endpoint is called by `navigator.sendBeacon` from a page that is often
 * in the middle of unloading. The browser cannot read the response, cannot
 * retry usefully, and must not be delayed. So every outcome — stored,
 * duplicate, rate-limited, malformed — is a `204`, and the body is empty.
 *
 * The exception is a browser claiming a server-only event, which is `403`.
 * That is not a mistake a real page makes, and it should be visible.
 *
 * ## What it refuses to be
 *
 * It cannot read a report, cannot reach an admin service, and cannot mark
 * anything paid. The only thing it can do is append a labelled row.
 */

/** The address is hashed for the rate-limit key and never stored. */
function limitKey(ip: string | null): string {
  return `analytics:${sha256(ip ?? "unknown").slice(0, 32)}`
}

export async function POST(request: Request): Promise<NextResponse> {
  const settings = await readAnalyticsSettings()
  if (!settings.enabled) return new NextResponse(null, { status: 204 })

  // Same-origin only. A beacon from our own pages carries our origin; a
  // cross-site post has no business writing to this table.
  const origin = request.headers.get("origin")
  if (origin) {
    try {
      const allowed = new URL(getAppUrl()).host
      if (new URL(origin).host !== allowed && !isLocalOrigin(origin)) {
        return new NextResponse(null, { status: 204 })
      }
    } catch {
      return new NextResponse(null, { status: 204 })
    }
  }

  const meta = await getRequestMeta()
  const limit = await hitRateLimit(limitKey(meta.ip ?? null), RATE_LIMIT_POLICIES.analyticsIngest)
  if (!limit.allowed) return new NextResponse(null, { status: 204 })

  // Read the body with a ceiling, before parsing. A declared length is a hint,
  // not a promise, so the text is measured too.
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (declared > MAX_BATCH_BYTES) return new NextResponse(null, { status: 204 })

  let raw: unknown
  try {
    const text = await request.text()
    if (text.length > MAX_BATCH_BYTES) return new NextResponse(null, { status: 204 })
    raw = JSON.parse(text)
  } catch {
    return new NextResponse(null, { status: 204 })
  }

  const userAgent = request.headers.get("user-agent")
  const host = request.headers.get("host") ?? ""

  const classification = classifyTraffic({
    userAgent,
    // A staff member browsing the public site carries their admin cookie. The
    // cookie's presence is all that is read; it is never decoded here.
    isStaff: Boolean(request.headers.get("cookie")?.includes("st_admin_session")),
    isLocalhost: /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host),
    isPreview: deploymentEnvironment() === "preview",
    settings,
  })

  try {
    const result = await ingestBatch(raw, {
      classification,
      userAgent,
      browser: browserName(userAgent),
      os: operatingSystem(userAgent),
      // Derived here rather than taken from the batch: the browser may say
      // whatever it likes, and the user-agent is the thing it already sends.
      device: deviceCategory(userAgent),
      ownHost: host,
    })

    if (!result.ok && result.reason === "forbidden_type") {
      return NextResponse.json({ error: "That event type is recorded by the server only." }, { status: 403 })
    }
  } catch (error) {
    // Analytics must never be the reason a page misbehaves. The failure is
    // logged without the payload, which carries visitor detail.
    console.error("[analytics] ingest failed:", error instanceof Error ? error.message : "unknown error")
  }

  return new NextResponse(null, { status: 204 })
}

function isLocalOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin)
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"
  } catch {
    return false
  }
}

/** A browser reaching this with GET is a misconfiguration, not an attack. */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ error: "This endpoint accepts POST beacons only." }, { status: 405 })
}

