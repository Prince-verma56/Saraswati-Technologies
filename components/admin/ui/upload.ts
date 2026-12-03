"use client"

import type { MediaCategory, MediaSummary } from "@/lib/admin/validation/media"

/** Uploads one file to the admin media endpoint (same-origin, session cookie). */
export async function uploadFile(
  file: File,
  fields: { altText?: string; category?: MediaCategory; displayName?: string; replaceId?: string } = {}
): Promise<{ ok: true; asset: MediaSummary } | { ok: false; error: string }> {
  const body = new FormData()
  body.set("file", file)
  if (fields.altText) body.set("altText", fields.altText)
  if (fields.category) body.set("category", fields.category)
  if (fields.displayName) body.set("displayName", fields.displayName)
  try {
    const response = await fetch(`/api/admin/media${fields.replaceId ? `?replace=${encodeURIComponent(fields.replaceId)}` : ""}`, {
      method: "POST",
      body,
      credentials: "same-origin",
    })
    const payload = (await response.json().catch(() => ({}))) as { asset?: MediaSummary; error?: string }
    if (!response.ok || !payload.asset) return { ok: false, error: payload.error ?? `Upload failed (${response.status}).` }
    return { ok: true, asset: payload.asset }
  } catch {
    return { ok: false, error: "The upload could not reach the server." }
  }
}

export const ACCEPT_ATTRIBUTE = "image/png,image/jpeg,image/webp,image/svg+xml"
