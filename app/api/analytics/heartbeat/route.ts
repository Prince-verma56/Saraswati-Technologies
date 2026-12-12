import { NextResponse } from "next/server"
import { z } from "zod"
import { sanitisePath } from "@/lib/analytics/events"
import { deviceCategory, classifyTraffic } from "@/lib/server/analytics/classify"
import { recordHeartbeat } from "@/lib/server/analytics/live"
import { deploymentEnvironment } from "@/lib/server/env"
import { hitRateLimit } from "@/lib/server/rate-limit"
import { RATE_LIMIT_POLICIES } from "@/lib/server/rate-limit-policies"
import { getRequestMeta } from "@/lib/server/request-context"
import { sha256 } from "@/lib/server/auth/crypto"
import { readAnalyticsSettings } from "@/lib/server/services/settings-service"

/**
 * "I am still here."
 *
 * Separate from the event route because it is a different kind of thing: it
 * writes nothing durable, touches no table, and its whole job is to push a
 * Redis key's expiry forward. Mixing it into ingestion would mean a presence
 * ping taking the same validation, deduplication and insert path as a real
 * event, for a value that is thrown away ninety seconds later.
 *
 * Answers 204 always. The page cannot act on a failure and must not wait.
 */

const schema = z
  .object({
    sessionId: z.string().trim().min(16).max(64),
    path: z.string().max(400),
  })
  .strict()

export async function POST(request: Request): Promise<NextResponse> {
  const settings = await readAnalyticsSettings()
  if (!settings.enabled || !settings.trackLiveVisitors) return new NextResponse(null, { status: 204 })

  const meta = await getRequestMeta()
  const limit = await hitRateLimit(`analytics-beat:${sha256(meta.ip ?? "unknown").slice(0, 32)}`, RATE_LIMIT_POLICIES.analyticsIngest)
  if (!limit.allowed) return new NextResponse(null, { status: 204 })

  let parsed: z.infer<typeof schema>
  try {
    const text = await request.text()
    if (text.length > 1024) return new NextResponse(null, { status: 204 })
    const result = schema.safeParse(JSON.parse(text))
    if (!result.success) return new NextResponse(null, { status: 204 })
    parsed = result.data
  } catch {
    return new NextResponse(null, { status: 204 })
  }

  const userAgent = request.headers.get("user-agent")
  const host = request.headers.get("host") ?? ""

  // Staff and crawlers are present, but they are not the audience. Counting
  // them would make the live panel read highest when the office is busiest.
  const classification = classifyTraffic({
    userAgent,
    isStaff: Boolean(request.headers.get("cookie")?.includes("st_admin_session")),
    isLocalhost: /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host),
    isPreview: deploymentEnvironment() === "preview",
    settings,
  })
  if (classification !== "visitor") return new NextResponse(null, { status: 204 })

  try {
    await recordHeartbeat(parsed.sessionId, {
      path: sanitisePath(parsed.path),
      device: deviceCategory(userAgent),
    })
  } catch {
    // Redis is unavailable. The live count reads low, which is wrong and
    // harmless; nothing permanent depends on it.
  }

  return new NextResponse(null, { status: 204 })
}
