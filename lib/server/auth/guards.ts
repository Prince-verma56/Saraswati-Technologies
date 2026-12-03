import "server-only"
import { cache } from "react"
import { z } from "zod"
import type { ActionResult } from "@/lib/admin/action-result"
import { hasPermission, type PermissionKey, type PermissionSnapshot } from "@/lib/admin/permissions"
import { hasDatabase, getAppUrl } from "../env"
import { ActionError, toActionResult } from "../errors"
import { readSessionToken, resolveSession, type AdminIdentity } from "./session"
import type { AuditActor } from "../audit"

export interface AdminContext extends AdminIdentity {
  actor: AuditActor
}

function toContext(identity: AdminIdentity): AdminContext {
  return { ...identity, actor: { id: identity.user.id, email: identity.user.email } }
}

/** The signed-in administrator for this request (memoised per request), or null. */
export const getCurrentAdmin = cache(async (): Promise<AdminContext | null> => {
  if (!hasDatabase()) return null
  const token = await readSessionToken()
  if (!token) return null
  const identity = await resolveSession(token)
  return identity ? toContext(identity) : null
})

export function can(admin: PermissionSnapshot, key: PermissionKey): boolean {
  return hasPermission(admin, key)
}

export function canAny(admin: PermissionSnapshot, keys: PermissionKey[]): boolean {
  return keys.some((key) => hasPermission(admin, key))
}

/** Only relative admin paths are accepted as post-login destinations (no open redirects). */
export function safeAdminPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/admin") || value.startsWith("//") || value.includes("\\")) return "/admin"
  if (/^\/admin\/(login|setup|forgot-password|reset-password|invite)/.test(value)) return "/admin"
  return value
}

/** Action guard: throws ActionError (never trusts any client-side check). */
export async function requireAdminAction(permission?: PermissionKey | PermissionKey[]): Promise<AdminContext> {
  const admin = await getCurrentAdmin()
  if (!admin) throw new ActionError("unauthenticated", "Your session has ended. Sign in again to continue.")
  if (permission) {
    const required = Array.isArray(permission) ? permission : [permission]
    if (!required.every((key) => can(admin, key))) {
      throw new ActionError("forbidden", "You do not have permission to perform this action.")
    }
  }
  return admin
}

export function assertCan(admin: PermissionSnapshot, key: PermissionKey): void {
  if (!can(admin, key)) throw new ActionError("forbidden", "You do not have permission to perform this action.")
}

/**
 * Standard wrapper for admin Server Actions: authenticate, authorise, validate
 * the input with the shared Zod schema, run the handler and map errors.
 */
export async function adminAction<S extends z.ZodType, T = undefined>(
  options: { permission?: PermissionKey | PermissionKey[]; schema: S; input: unknown },
  handler: (context: { admin: AdminContext; data: z.output<S> }) => Promise<ActionResult<T>>
): Promise<ActionResult<T>> {
  try {
    const admin = await requireAdminAction(options.permission)
    const data = options.schema.parse(options.input)
    return await handler({ admin, data })
  } catch (error) {
    return toActionResult<T>(error)
  }
}

/**
 * Cross-site request check for Route Handlers that change state or return
 * private data. Server Actions get Next.js's built-in Origin/Host comparison;
 * route handlers must check explicitly.
 */
export function isSameOriginRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site")
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false
  const origin = request.headers.get("origin")
  if (!origin) return fetchSite === "same-origin" || fetchSite === "none" || request.method === "GET"
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  try {
    const originUrl = new URL(origin)
    return originUrl.host === host || originUrl.origin === new URL(getAppUrl()).origin
  } catch {
    return false
  }
}

/** Route-handler guard returning either the admin or a ready JSON error response. */
export async function authorizeRequest(
  request: Request,
  permission: PermissionKey
): Promise<{ admin: AdminContext; response?: undefined } | { admin?: undefined; response: Response }> {
  if (!isSameOriginRequest(request)) {
    return { response: Response.json({ error: "Cross-site request rejected." }, { status: 403 }) }
  }
  const admin = await getCurrentAdmin()
  if (!admin) return { response: Response.json({ error: "Authentication required." }, { status: 401 }) }
  if (!can(admin, permission)) return { response: Response.json({ error: "Forbidden." }, { status: 403 }) }
  return { admin }
}
