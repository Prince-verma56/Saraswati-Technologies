import "server-only"
import type { TrafficClassification } from "../db/schema/analytics"

/**
 * Deciding what kind of traffic a request is, from what it already sends.
 *
 * ## What this is not
 *
 * Not fingerprinting. Every input here is a header the browser volunteers to
 * every site it visits; nothing is combined to identify a person, and nothing
 * is stored but a coarse category. The user-agent string itself is read and
 * discarded — only the word "mobile" or "Chrome" survives.
 *
 * The IP address is never read, stored, or hashed. It is the one field that
 * could re-identify somebody, and the cheapest way not to leak it is not to
 * touch it.
 */

/**
 * Crawlers, by the token they put in their own user-agent.
 *
 * Deliberately conservative. A false positive silently deletes a real
 * visitor's activity from every report, and nobody ever notices — so this
 * matches only agents that announce themselves, and anything unrecognised is
 * treated as a person.
 */
const BOT_TOKENS = [
  "bot",
  "crawler",
  "spider",
  "crawling",
  "slurp",
  "googlebot",
  "bingbot",
  "yandex",
  "duckduckbot",
  "baiduspider",
  "facebookexternalhit",
  "ia_archiver",
  "semrush",
  "ahrefs",
  "mj12",
  "dotbot",
  "petalbot",
  "headlesschrome",
  "phantomjs",
  "puppeteer",
  "playwright",
  "curl/",
  "wget/",
  "python-requests",
  "node-fetch",
  "axios/",
  "go-http-client",
  "lighthouse",
  "pingdom",
  "uptimerobot",
  "monitoring",
]

export function looksLikeBot(userAgent: string | null): boolean {
  if (!userAgent) return true // No user-agent at all is not a browser.
  const ua = userAgent.toLowerCase()
  return BOT_TOKENS.some((token) => ua.includes(token))
}

export type DeviceCategory = "desktop" | "mobile" | "tablet" | "unknown"

/**
 * Device class from the user-agent, coarsely.
 *
 * Tablet is checked first: an iPad's user-agent contains "mobile" too, so the
 * obvious order gets it wrong.
 */
export function deviceCategory(userAgent: string | null): DeviceCategory {
  if (!userAgent) return "unknown"
  const ua = userAgent.toLowerCase()
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(ua)) return "tablet"
  if (/mobi|iphone|ipod|android.*mobile|windows phone/.test(ua)) return "mobile"
  if (/windows|macintosh|linux|cros/.test(ua)) return "desktop"
  return "unknown"
}

export function browserName(userAgent: string | null): string {
  if (!userAgent) return "unknown"
  const ua = userAgent
  // Order matters: Edge and Opera both claim to be Chrome, Chrome claims Safari.
  if (/Edg\//.test(ua)) return "Edge"
  if (/OPR\/|Opera/.test(ua)) return "Opera"
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet"
  if (/Firefox\//.test(ua)) return "Firefox"
  if (/Chrome\//.test(ua)) return "Chrome"
  if (/Safari\//.test(ua)) return "Safari"
  return "unknown"
}

export function operatingSystem(userAgent: string | null): string {
  if (!userAgent) return "unknown"
  const ua = userAgent
  if (/Windows NT/.test(ua)) return "Windows"
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS"
  if (/Android/.test(ua)) return "Android"
  if (/Mac OS X/.test(ua)) return "macOS"
  if (/CrOS/.test(ua)) return "ChromeOS"
  if (/Linux/.test(ua)) return "Linux"
  return "unknown"
}

export type TrafficSource = "direct" | "search" | "referral" | "social" | "campaign" | "unknown"

const SEARCH_HOSTS = ["google.", "bing.", "duckduckgo.", "yahoo.", "yandex.", "baidu.", "ecosia.", "brave.", "startpage."]
const SOCIAL_HOSTS = [
  "facebook.",
  "instagram.",
  "linkedin.",
  "twitter.",
  "x.com",
  "t.co",
  "youtube.",
  "whatsapp.",
  "reddit.",
  "pinterest.",
  "quora.",
  "telegram.",
]

/**
 * Where a session came from.
 *
 * A campaign wins over everything, because a tagged link is the one case where
 * the owner has told us the answer. After that, the referring host decides.
 */
export function classifySource(input: {
  referrerDomain: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
}): TrafficSource {
  if (input.utmSource || input.utmMedium || input.utmCampaign) return "campaign"
  const host = input.referrerDomain.toLowerCase()
  if (!host) return "direct"
  if (SEARCH_HOSTS.some((entry) => host.includes(entry))) return "search"
  if (SOCIAL_HOSTS.some((entry) => host.includes(entry))) return "social"
  return "referral"
}

export interface ClassificationInput {
  userAgent: string | null
  /** True when an administrator session cookie was presented with the request. */
  isStaff: boolean
  isLocalhost: boolean
  isPreview: boolean
  settings: {
    excludeAdmins: boolean
    excludeLocalhost: boolean
    excludePreview: boolean
    excludeBots: boolean
  }
}

/**
 * Which bucket this traffic belongs in.
 *
 * Nothing is discarded here. Staff, bots and preview traffic are **recorded
 * and labelled**, not dropped — so a report can exclude them by default and
 * an administrator can still look at them deliberately. Deleting data on an
 * uncertain guess is not recoverable; labelling it is.
 */
export function classifyTraffic(input: ClassificationInput): TrafficClassification {
  if (input.settings.excludeBots && looksLikeBot(input.userAgent)) return "bot"
  if (input.settings.excludeAdmins && input.isStaff) return "internal"
  if (input.settings.excludeLocalhost && input.isLocalhost) return "internal"
  if (input.settings.excludePreview && input.isPreview) return "internal"
  return "visitor"
}

/**
 * The host of a referrer, or empty for one of our own pages.
 *
 * Only the host is kept. A referring *path* can carry a search query, which is
 * exactly the kind of thing that should not end up in an analytics table.
 */
export function referrerHost(referrer: string | null | undefined, ownHost: string): string {
  if (!referrer) return ""
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "")
    if (!host || host === ownHost.toLowerCase().replace(/^www\./, "")) return ""
    return host.slice(0, 120)
  } catch {
    return ""
  }
}
