/**
 * Google Drive links, built rather than pasted.
 *
 * ## Why identifiers are stored and URLs are built
 *
 * A free-text "download URL" column is a redirect waiting to happen: anyone
 * who can edit a package can point the site's primary call to action at any
 * address on the internet, and nothing downstream would question it. So the
 * admin panel accepts a Drive share link, this module *parses an identifier
 * out of it*, and only the identifier is stored. Every URL the site emits is
 * then produced by one of the builders below, against one allow-listed host.
 *
 * ## A folder id is not a file id
 *
 * `/drive/folders/<id>` and `/file/d/<id>` are different kinds of thing, and
 * a folder id substituted into a file URL produces a plausible-looking link
 * that 404s. They are parsed separately and never interchanged.
 *
 * Client-safe: no server imports, because the confirmation dialog in the
 * browser needs exactly the same builders the server uses.
 */

/** Hosts a resource may be served from. Nothing else is accepted, ever. */
export const APPROVED_DOWNLOAD_HOSTS = ["drive.google.com", "docs.google.com", "drive.usercontent.google.com"] as const

/**
 * Drive identifiers are URL-safe base64-ish. The lower bound rejects the
 * fragments that fall out of a mis-parsed URL ("view", "d", "edit"); the upper
 * bound is well past anything Drive issues.
 */
const DRIVE_ID = /^[A-Za-z0-9_-]{16,100}$/

export function isDriveId(value: string): boolean {
  return DRIVE_ID.test(value)
}

/**
 * The identifier of an individual file, from a share link or from a bare id.
 *
 * Accepts the three forms Drive hands out — `/file/d/<id>/view`,
 * `/open?id=<id>` and `/uc?id=<id>` — and refuses a folder URL outright
 * rather than returning its id, because that is the mistake this exists to
 * prevent. Returns null for anything else.
 */
export function parseDriveFileId(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  if (isDriveId(value) && !value.includes("/")) return value

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== "https:") return null
  if (!(APPROVED_DOWNLOAD_HOSTS as readonly string[]).includes(url.hostname)) return null
  // A folder link carries a folder id. Refusing it is the point.
  if (url.pathname.includes("/folders/")) return null

  const fromPath = url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{16,100})/)?.[1]
  const candidate = fromPath ?? url.searchParams.get("id") ?? ""
  return isDriveId(candidate) ? candidate : null
}

/** The identifier of a shared folder, from a folder link or a bare id. */
export function parseDriveFolderId(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  if (isDriveId(value) && !value.includes("/")) return value

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== "https:") return null
  if (!(APPROVED_DOWNLOAD_HOSTS as readonly string[]).includes(url.hostname)) return null

  const fromPath = url.pathname.match(/\/folders\/([A-Za-z0-9_-]{16,100})/)?.[1]
  const candidate = fromPath ?? url.searchParams.get("id") ?? ""
  return isDriveId(candidate) ? candidate : null
}

/** Drive's own page for the file: the "Open in Google Drive" destination. */
export function driveFileViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
}

/**
 * The download endpoint: the bytes themselves, with no interstitial.
 *
 * ## Why this address and not `drive.google.com/uc?export=download`
 *
 * That one answers with a 303 to the host below, and for a file too large for
 * Google to scan — both packages here are — the visitor lands on a page
 * headed "Google Drive can't scan this file for viruses" and has to press
 * "Download anyway". Nothing is wrong, but it reads as a warning about *our*
 * software on a domain that is not ours, which is the opposite of what a
 * download from an enterprise supplier should feel like.
 *
 * `confirm=t` is the acknowledgement that page exists to collect. Going
 * straight to the final host with it returns `200` and the bytes:
 *
 *     Content-Type: application/octet-stream
 *     Content-Disposition: attachment; filename="…"
 *     Content-Length: 586596001
 *     Access-Control-Allow-Origin: *
 *
 * So the browser starts the transfer where the visitor already is, and never
 * sees a Google page at all.
 *
 * ## What this does not change
 *
 * The *filename* the visitor ends up with. It comes from that
 * `Content-Disposition`, which Drive builds from the file's own name, and no
 * amount of linking changes it — only renaming the file in Drive does. The
 * alternative, streaming hundreds of megabytes through this application to
 * rewrite one header, would cost minutes of occupied server per download.
 */
export function driveFileDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`
}

/** An embeddable viewer for a PDF held in Drive. */
export function driveFilePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
}

/** The shared folder, offered when an individual file stops resolving. */
export function driveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`
}

/**
 * A last check before an address reaches `href` or `window.open`.
 *
 * Everything on the site is built by the functions above, so this should never
 * fail. It exists because "should never" is not a security property, and the
 * cost of being wrong is a visitor sent somewhere we did not choose.
 */
export function isApprovedDownloadUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && (APPROVED_DOWNLOAD_HOSTS as readonly string[]).includes(url.hostname)
  } catch {
    return false
  }
}
