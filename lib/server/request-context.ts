import "server-only"
import { headers } from "next/headers"

export interface RequestMeta {
  ip: string | null
  userAgent: string | null
}

/**
 * Client address and user agent for audit records and rate limiting.
 * Trusts the first X-Forwarded-For hop, which is correct behind Vercel or a
 * correctly configured reverse proxy; see ADMIN_SECURITY_PLAN.md before
 * exposing the Node server directly.
 */
export function requestMetaFromHeaders(source: Headers): RequestMeta {
  const forwarded = source.get("x-forwarded-for")?.split(",")[0]?.trim()
  const ip = forwarded || source.get("x-real-ip")?.trim() || null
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
