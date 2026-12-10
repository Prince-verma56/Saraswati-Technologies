import "server-only"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { getEnv, isLocalHost } from "../env"
import type { MailAttachment } from "../mail"

/**
 * The brand mark and the image policy for transactional e-mail.
 *
 * ## The logo travels with the message
 *
 * A remote `<img>` in an e-mail is loaded only if the reader's client decides
 * to, and never at all when the site is on `localhost`. The header mark is
 * therefore attached to every message and referenced by `cid:`, so the brand
 * renders on first open, offline, and in a client with remote images blocked.
 * It is a 440px PNG of about 9 KB — small enough that attaching it to every
 * message costs nothing worth measuring.
 *
 * ## So do the product images
 *
 * The catalogue renders are 1–1.5 MB each, so they are not attached. A
 * pre-built 152px thumbnail of about 10 KB is (`npm run media:email-thumbnails`).
 * The same reasoning applies: a linked image needs the reader's client to load
 * remote content and the site to be publicly reachable, and in development
 * neither holds.
 *
 * Three steps, in order, for each image:
 *
 *  1. a built thumbnail on disk → attached and referenced by `cid:`;
 *  2. otherwise a publicly reachable origin → linked absolutely;
 *  3. otherwise nothing → the renderer draws its branded monogram tile.
 *
 * No message ever shows a broken image; it shows a deliberate fallback.
 */

const LOGO_FILE = path.join(process.cwd(), "public", "logos", "saraswati-email-logo.png")

/** The `src` the header mark is referenced by inside a sent message. */
export const BRAND_LOGO_CID = "saraswati-brand-logo"
export const BRAND_LOGO_SRC = `cid:${BRAND_LOGO_CID}`

/** Where a browser (the admin preview) can load the same mark from. */
export const BRAND_LOGO_PUBLIC_PATH = "/logos/saraswati-email-logo.png"

let cached: Buffer | null = null

/**
 * The inline logo attachment, or null if the file cannot be read.
 *
 * A missing file is never fatal: the renderer falls back to the company name
 * set in type, which is a worse header but a delivered message.
 */
export async function brandLogoAttachment(): Promise<(MailAttachment & { cid: string }) | null> {
  try {
    cached ??= await readFile(LOGO_FILE)
    return {
      filename: "saraswati-technologies.png",
      content: cached,
      contentType: "image/png",
      cid: BRAND_LOGO_CID,
    }
  } catch {
    return null
  }
}

/**
 * The origin product images may be linked from, or undefined when the
 * configured origin is not reachable from someone else's inbox.
 */
export function publicImageBase(): string | undefined {
  const appUrl = getEnv().APP_URL
  if (!appUrl) return undefined
  try {
    const url = new URL(appUrl)
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined
    if (isLocalHost(appUrl)) return undefined
    return url.origin
  } catch {
    return undefined
  }
}

/**
 * Normalises a stored image reference for the e-mail layer, or undefined.
 *
 * `mediaRef` is either a site-absolute path ("/images/...") or an absolute URL
 * already. Anything else — a bare filename, a media-library UUID, a `data:`
 * URI — is refused rather than guessed at, because a guess becomes a broken
 * image in somebody's inbox. Resolving the reference to an attachment or an
 * absolute link happens later, in `resolveEmailImages`.
 */
export function emailImageUrl(mediaRef: string | null | undefined): string | undefined {
  if (!mediaRef) return undefined
  const trimmed = mediaRef.trim()
  if (!trimmed) return undefined
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("cid:")) return trimmed
  return trimmed.startsWith("/") ? trimmed : undefined
}

const THUMBNAIL_DIR = path.join(process.cwd(), "public", "images", "email", "products")

/** Only the file name is used, so a reference can never read outside the folder. */
async function readThumbnail(reference: string): Promise<Buffer | null> {
  const name = path.basename(reference)
  if (!/^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp)$/i.test(name)) return null
  try {
    return await readFile(path.join(THUMBNAIL_DIR, `${path.parse(name).name}.png`))
  } catch {
    return null
  }
}

export interface ResolvedImages<T> {
  items: T[]
  attachments: (MailAttachment & { cid: string })[]
}

/**
 * Turns each item's image reference into something that will actually render.
 *
 * Returns the rewritten items plus the attachments they now depend on. One
 * attachment per distinct image: two lines of the same product do not carry
 * the picture twice.
 */
export async function resolveEmailImages<T extends { imageUrl?: string }>(items: T[]): Promise<ResolvedImages<T>> {
  const attachments: (MailAttachment & { cid: string })[] = []
  const byReference = new Map<string, string | undefined>()
  const base = publicImageBase()

  const resolved: T[] = []
  for (const item of items) {
    const reference = item.imageUrl
    if (!reference || reference.startsWith("cid:") || /^https?:\/\//i.test(reference)) {
      resolved.push(item)
      continue
    }

    if (!byReference.has(reference)) {
      const thumbnail = await readThumbnail(reference)
      if (thumbnail) {
        const cid = `product-${attachments.length + 1}-${path.parse(path.basename(reference)).name}`
        attachments.push({
          filename: `${path.parse(path.basename(reference)).name}.png`,
          content: thumbnail,
          contentType: "image/png",
          cid,
        })
        byReference.set(reference, `cid:${cid}`)
      } else {
        byReference.set(reference, base ? `${base}${reference}` : undefined)
      }
    }

    const src = byReference.get(reference)
    resolved.push(src ? { ...item, imageUrl: src } : { ...item, imageUrl: undefined })
  }

  return { items: resolved, attachments }
}
