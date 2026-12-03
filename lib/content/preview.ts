/** Public paths only: no protocol-relative, admin or API destinations (no open redirect). */
export function safePreviewPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null
  if (/^\/(admin|api)(\/|$|\?|#)/.test(value)) return null
  return value.slice(0, 500)
}

/** Link the admin editors use to open a public page with drafts visible. */
export function previewHref(publicPath: string): string {
  return `/api/preview?path=${encodeURIComponent(publicPath)}`
}
