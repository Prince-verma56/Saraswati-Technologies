import "server-only"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { getCurrentAdmin, safeAdminPath, type AdminContext } from "./guards"

/**
 * Admin pages are per-request by nature (session, live data). Declaring that
 * up front lets the database driver use randomness (SCRAM nonces, UUIDs)
 * without tripping Cache Components' prerender checks.
 */
export async function requestTimeRendering(): Promise<void> {
  await connection()
}

/**
 * Page guard: redirects to the login page when there is no valid session.
 * Permission checks happen in the page (`can`) so it can render an access-denied
 * state instead of a redirect loop.
 */
export async function requireAdminPage(): Promise<AdminContext> {
  await connection()
  const admin = await getCurrentAdmin()
  if (!admin) {
    const path = (await headers()).get("x-admin-pathname")
    redirect(`/admin/login?next=${encodeURIComponent(safeAdminPath(path))}`)
  }
  return admin
}
