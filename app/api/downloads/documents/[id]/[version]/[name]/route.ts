import { connection } from "next/server"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { ENTITLEMENT_MESSAGES, resolveEntitlement } from "@/lib/server/downloads/entitlement"
import { getStorage } from "@/lib/server/storage"
import { readDocumentForDelivery } from "@/lib/server/services/installation-document-service"

/**
 * Serves an uploaded installation guide.
 *
 * ## Why this is not `/media/...`
 *
 * The media route exists to serve images to everybody, as fast and as
 * immutably as possible. A guide is a different thing: who may read it is a
 * decision recorded on the row, and that decision has to be applied on every
 * single request. So this route reads the live row rather than a cached
 * snapshot, and a guide that is unpublished or restricted stops being served
 * at once rather than when a cache expires.
 *
 * ## Caching
 *
 * A public guide is cached by the browser against a versioned URL, so
 * replacing the file changes the address. A restricted one is `no-store`:
 * caching it would leave a customer's copy in a shared proxy, and the saving
 * is not worth that.
 *
 * ## Why the bytes are read and re-sent rather than redirected
 *
 * A PDF is small. Streaming one through here costs very little and is what
 * makes the access check real — a signed URL to object storage could be
 * forwarded to anybody, and an unsigned one would be public whatever this
 * row says.
 */

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; version: string; name: string }> }
) {
  await connection()
  const { id, version } = await params

  const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" }
  if (!UUID_PATTERN.test(id)) return new Response("Not found", { status: 404, headers: noStore })

  let document
  try {
    document = await readDocumentForDelivery(id)
  } catch (error) {
    console.error("[downloads] document read failed", error instanceof Error ? error.message : error)
    return new Response("This document is temporarily unavailable.", { status: 503, headers: noStore })
  }

  if (!document || document.source !== "upload" || !document.storageKey) {
    return new Response("Not found", { status: 404, headers: noStore })
  }

  const entitlement = await resolveEntitlement(document.visibility)
  if (!entitlement.granted) {
    const message = ENTITLEMENT_MESSAGES[entitlement.reason as keyof typeof ENTITLEMENT_MESSAGES] ?? ENTITLEMENT_MESSAGES.forbidden
    return new Response(message, { status: entitlement.requiresSignIn ? 401 : 403, headers: noStore })
  }

  // An unpublished guide stays readable to an administrator — that is how a
  // draft is checked before it goes out — and to nobody else.
  if (!document.published && entitlement.reason !== "admin") {
    return new Response("Not found", { status: 404, headers: noStore })
  }

  // The version in the URL is a cache key, not an archive: only the current
  // file exists. An old address redirects to the current one rather than
  // serving bytes that are no longer the published guide.
  if (version !== String(document.fileVersion)) {
    const location = `/api/downloads/documents/${document.id}/${document.fileVersion}/${encodeURIComponent(document.fileName || "document.pdf")}`
    return new Response(null, { status: 307, headers: { Location: location, ...noStore } })
  }

  let body: Buffer | null
  try {
    body = await getStorage().get(document.storageKey)
  } catch (error) {
    console.error("[downloads] document fetch failed", error instanceof Error ? error.message : error)
    return new Response("This document is temporarily unavailable.", { status: 503, headers: noStore })
  }
  if (!body) return new Response("Not found", { status: 404, headers: noStore })

  const isPublic = document.visibility === "public"
  const fileName = (document.fileName || "guide.pdf").replace(/["\\]/g, "")

  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(body.length),
      // Inline, so the browser's own viewer opens it rather than forcing a
      // save; the page offers an explicit download action alongside.
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Cache-Control": isPublic ? "public, max-age=3600, must-revalidate" : "no-store, private",
      "X-Content-Type-Options": "nosniff",
      // A PDF served from our own origin should not be able to reach out.
      "Content-Security-Policy": "default-src 'none'; object-src 'self'; plugin-types application/pdf; sandbox",
      ...(isPublic ? {} : { "X-Robots-Tag": "noindex" }),
    },
  })
}
