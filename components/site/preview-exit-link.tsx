"use client"

import { usePathname } from "next/navigation"

/** Exits preview and stays on the current page (now showing the published version). */
export function PreviewExitLink() {
  const pathname = usePathname() ?? "/"
  return (
    <a
      href={`/api/preview/exit?path=${encodeURIComponent(pathname)}`}
      className="rounded-full bg-white/15 px-3 py-1 font-semibold transition-colors hover:bg-white/25"
    >
      Exit preview
    </a>
  )
}
