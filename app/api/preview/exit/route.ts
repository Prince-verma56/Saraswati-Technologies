import { draftMode } from "next/headers"
import { redirect } from "next/navigation"
import { safePreviewPath } from "@/lib/content/preview"

/** Leaves Draft Mode and returns to the published version of the page. */
export async function GET(request: Request) {
  ;(await draftMode()).disable()
  redirect(safePreviewPath(new URL(request.url).searchParams.get("path")) ?? "/")
}
