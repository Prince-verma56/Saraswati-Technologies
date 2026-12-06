import "server-only"
import { headers } from "next/headers"

export interface RequestMeta {
  ip: string | null
  userAgent: string | null
}

/**
 * Client address and user agent for audit records and rate limiting.
 *
 * Header trust matters here: per-IP rate limits are only as good as the
 * address they key on. A client can put anything in `x-forwarded-for`, so it
 * is read last. Vercel overwrites `x-vercel-forwarded-for` and `x-real-ip` on
 * the edge with the observed peer address and strips client-supplied copies,
 * so those are trusted first. Behind a different proxy, make sure it does the
 * same before exposing the Node server directly; see ADMIN_SECURITY_PLAN.md.
 */
export function requestMetaFromHeaders(source: Headers): RequestMeta {
  const platform = source.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || source.get("x-real-ip")?.trim()
  const forwarded = source.get("x-forwarded-for")?.split(",")[0]?.trim()
  const ip = platform || forwarded || null
  const userAgent = source.get("user-agent")
  return {
    ip: ip ? ip.slice(0, 64) : null,
    userAgent: userAgent ? userAgent.slice(0, 400) : null,
  }
}

/** Request metadata inside Server Actions and Route Handlers; empty outside a request (CLI). */
export async function getRequestMeta(): Promise<RequestMeta> {
  try {
    return requestMetaFromHeaders(await headers())
  } catch {
    return { ip: null, userAgent: null }
  }
}
