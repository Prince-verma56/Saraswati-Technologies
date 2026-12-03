import { NextResponse, type NextRequest } from "next/server"

/**
 * Optimistic admin gate. Requests without a session cookie are redirected to
 * the login page before any rendering. This is NOT the security boundary — the
 * cookie is not validated here; every page, Server Action and route handler
 * verifies the session and permissions against the database itself.
 * Also forwards the requested path so pages can build a post-login `next` URL.
 */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/setup", "/admin/forgot-password", "/admin/reset-password", "/admin/invite"]

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const isPublic = PUBLIC_ADMIN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  const hasSession = request.cookies.has("__Host-st_admin_session") || request.cookies.has("st_admin_session")

  if (!isPublic && !hasSession) {
    const login = new URL("/admin/login", request.url)
    login.searchParams.set("next", `${pathname}${search}`)
    return NextResponse.redirect(login)
  }

  const headers = new Headers(request.headers)
  headers.set("x-admin-pathname", `${pathname}${search}`)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
}
