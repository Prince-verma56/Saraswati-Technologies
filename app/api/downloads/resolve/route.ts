import { connection } from "next/server"
import { isApprovedDownloadUrl } from "@/lib/downloads/drive"
import { isSameOriginRequest } from "@/lib/server/auth/guards"
import { ENTITLEMENT_MESSAGES, resolveEntitlement } from "@/lib/server/downloads/entitlement"
import { hasDatabase } from "@/lib/server/env"
import { readPackageForResolution } from "@/lib/server/services/software-package-service"

/**
 * Hands over the address of a package, once.
 *
 * ## Why a request rather than a link in the page
 *
 * A restricted package's URL must not be in the HTML, in a prefetch, or in a
 * cached API response — "only customers may download this" is not a property
 * of a button, it is a property of an address, and the moment the address is
 * rendered it has left. So the public page renders a button with no address
 * at all, and the address is fetched here, per request, with the session
 * read on the server.
 *
 * Public packages go through the same door. They could be linked directly,
 * and the page does carry their URL for the benefit of middle-click and
 * "copy link address" — but routing the button through one place means one
 * implementation of the checks, and a package switched from public to
 * customers-only starts being enforced on the next request rather than after
 * a cache expires.
 *
 * ## What this never does
 *
 * It does not fetch the file. It returns an address on an approved host and
 * the browser goes there itself. Proxying 560 MB through this handler would
 * occupy a server process for minutes per visitor and would put the whole
 * transfer on the application's bandwidth, for no benefit to anyone.
 */

interface ResolveBody {
  slug?: unknown
  /** `download` goes to the file; `view` goes to Drive's page for it. */
  intent?: unknown
}

export async function POST(request: Request) {
  await connection()

  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "Cross-site request rejected." }, { status: 403, headers: { "Cache-Control": "no-store" } })
  }
  if (!hasDatabase()) {
    return Response.json({ error: "Downloads are temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }

  let body: ResolveBody
  try {
    body = (await request.json()) as ResolveBody
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }

  const slug = typeof body.slug === "string" ? body.slug.trim().slice(0, 120) : ""
  const intent = body.intent === "view" ? "view" : "download"
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return Response.json({ error: "Invalid request." }, { status: 400, headers: { "Cache-Control": "no-store" } })
  }

  let found
  try {
    found = await readPackageForResolution(slug)
  } catch (error) {
    console.error("[downloads] resolve failed", error instanceof Error ? error.message : error)
    return Response.json({ error: "Downloads are temporarily unavailable. Try again shortly." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }

  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }

  if (!found) {
    // Covers a package that was unpublished, archived, deleted or scheduled
    // for later, and a slug that never existed. One answer for all of them,
    // so the endpoint is not a way to enumerate unpublished work.
    return Response.json(
      { error: "This package is no longer available. It may have been withdrawn or replaced." },
      { status: 404, headers }
    )
  }

  const entitlement = await resolveEntitlement(found.visibility)
  if (!entitlement.granted) {
    return Response.json(
      {
        error: ENTITLEMENT_MESSAGES[entitlement.reason as keyof typeof ENTITLEMENT_MESSAGES] ?? ENTITLEMENT_MESSAGES.forbidden,
        requiresSignIn: entitlement.requiresSignIn,
      },
      { status: entitlement.requiresSignIn ? 401 : 403, headers }
    )
  }

  const url = intent === "view" ? found.package.viewUrl : found.package.downloadUrl
  const folderUrl = found.package.folderUrl

  if (!url || !isApprovedDownloadUrl(url)) {
    // The package is published but its file link is missing or no longer
    // points at an approved host. The folder, if there is one, is a genuine
    // way forward; a broken button is not.
    return Response.json(
      {
        error: "The file link for this package is not available right now.",
        folderUrl: folderUrl && isApprovedDownloadUrl(folderUrl) ? folderUrl : undefined,
      },
      { status: 409, headers }
    )
  }

  return Response.json(
    {
      url,
      folderUrl: folderUrl && isApprovedDownloadUrl(folderUrl) ? folderUrl : undefined,
      fileName: found.package.fileName,
      /**
       * Said plainly, because it is the difference between a working link and
       * one the visitor reports as broken: Google interrupts a download of a
       * file it is too large to scan with a warning page.
       */
      hostedBy: "Google Drive",
    },
    { status: 200, headers }
  )
}
