import { draftMode } from "next/headers"
import { Eye } from "lucide-react"
import { PreviewExitLink } from "./preview-exit-link"

/**
 * Shown only while an administrator has Draft Mode enabled (via /api/preview).
 * Reads request state, so it renders inside a <Suspense> boundary.
 */
export async function PreviewBanner() {
  const { isEnabled } = await draftMode()
  if (!isEnabled) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 bg-[#1c1f5c] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.5)]"
    >
      <Eye aria-hidden="true" className="size-4 text-[#b9a8ff]" />
      <span>Preview mode — you are viewing unpublished draft content.</span>
      <PreviewExitLink />
    </div>
  )
}
