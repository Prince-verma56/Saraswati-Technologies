import { draftMode } from "next/headers"
import { redirect } from "next/navigation"
import { safePreviewPath } from "@/lib/content/preview"
import { canAny, getCurrentAdmin } from "@/lib/server/auth/guards"

/**
 * Enables Draft Mode for a signed-in administrator who can view content, then
 * opens the requested public page showing unpublished drafts. Draft Mode only
 * changes what this browser sees; drafts are never written to any cache.
 * Usage: /api/preview?path=<url-encoded public path>
 */
export async function GET(request: Request) {
  const path = safePreviewPath(new URL(request.url).searchParams.get("path"))
  if (!path) return new Response("Invalid preview path.", { status: 400 })

  const admin = await getCurrentAdmin()
  if (!admin) redirect("/admin/login")
  if (!canAny(admin, ["content.view", "services.view", "case_studies.view", "careers.view"])) {
    return new Response("You do not have permission to preview content.", { status: 403 })
  }

  ;(await draftMode()).enable()
  redirect(path)
}
