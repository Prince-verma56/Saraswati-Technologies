import { connection } from "next/server"
import { readMediaFile } from "@/lib/content/media-file"

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"])

/**
 * Public delivery of uploaded media. URLs are versioned, so responses are
 * immutable; SVGs carry a sandboxing CSP so opening one directly can never run
 * script on this origin.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; version: string; name: string }> }) {
  await connection()
  const { id, version } = await params
  let result
  try {
    result = await readMediaFile(id, version)
  } catch (error) {
    console.error("[media] read failed", error instanceof Error ? error.message : error)
    return new Response("Media temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } })
  }

  if (result.kind === "missing") {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } })
  }
  if (result.kind === "moved") {
    return new Response(null, { status: 307, headers: { Location: result.location, "Cache-Control": "no-store" } })
  }

  const contentType = ALLOWED_TYPES.has(result.mimeType) ? result.mimeType : "application/octet-stream"
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Length": String(result.body.length),
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
  }
  if (contentType === "image/svg+xml") {
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
  }
  return new Response(new Uint8Array(result.body), { status: 200, headers })
}
