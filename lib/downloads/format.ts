/**
 * The vocabulary of the download centre, in one place.
 *
 * Client-safe: the public cards, the admin editors and the analytics reports
 * all name a platform, and three copies of "macOS" is two chances to write
 * "MacOS".
 */

export const DOWNLOAD_PLATFORMS = ["windows", "macos", "linux", "cross_platform"] as const
export type DownloadPlatform = (typeof DOWNLOAD_PLATFORMS)[number]

export const PLATFORM_LABELS: Record<DownloadPlatform, string> = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  cross_platform: "Cross-platform",
}

/** The longer form, for a card's metadata row. */
export const PLATFORM_DETAIL: Record<DownloadPlatform, string> = {
  windows: "Microsoft Windows",
  macos: "Apple macOS",
  linux: "Linux",
  cross_platform: "Windows, macOS and Linux",
}

export function isDownloadPlatform(value: string): value is DownloadPlatform {
  return (DOWNLOAD_PLATFORMS as readonly string[]).includes(value)
}

export const RESOURCE_VISIBILITIES = ["public", "customers", "internal"] as const
export type ResourceVisibility = (typeof RESOURCE_VISIBILITIES)[number]

export const VISIBILITY_LABELS: Record<ResourceVisibility, string> = {
  public: "Public download",
  customers: "Verified customers only",
  internal: "Internal / admin only",
}

export const VISIBILITY_DESCRIPTIONS: Record<ResourceVisibility, string> = {
  public: "Anyone can see and download this, with no account.",
  customers: "Only a signed-in customer with a verified e-mail address can obtain it.",
  internal: "Never served to the public site. Administrators only.",
}

/**
 * Bytes as a person reads them.
 *
 * Binary units, because that is what Google Drive's own interface shows and a
 * card that disagrees with the page it links to looks wrong even when it is
 * arithmetically right.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ""
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value < 10 ? value.toFixed(2) : value.toFixed(1)} ${units[unit]}`
}

/** `For Windows.ZIP` → `ZIP`. Empty when the name carries no extension. */
export function fileExtension(fileName: string): string {
  const match = fileName.trim().match(/\.([A-Za-z0-9]{1,8})$/)
  return match ? match[1]!.toUpperCase() : ""
}

/** An ISO date or timestamp as `12 December 2026`. Empty for anything else. */
export function formatResourceDate(value: string | null | undefined): string {
  if (!value) return ""
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
}

/**
 * Whether this visitor's own machine can run the package.
 *
 * Used only to add a note — "this is a Windows installer and you appear to be
 * on a Mac" — never to hide anything. People download installers for other
 * machines all the time, and a page that decides it knows better is wrong
 * more often than it is helpful.
 */
export function detectPlatform(userAgent: string): DownloadPlatform | null {
  const agent = userAgent.toLowerCase()
  if (/windows|win32|win64/.test(agent)) return "windows"
  if (/mac os x|macintosh/.test(agent) && !/iphone|ipad|ipod/.test(agent)) return "macos"
  if (/linux/.test(agent) && !/android/.test(agent)) return "linux"
  return null
}

/** True for a phone or tablet, which cannot run a desktop installer. */
export function isHandheld(userAgent: string): boolean {
  return /android|iphone|ipad|ipod|windows phone/i.test(userAgent)
}
