import { z } from "zod"

/**
 * What may be tracked, and what may be claimed by whom.
 *
 * Client-safe: the browser bundles this, so it holds names and shapes and
 * nothing else.
 *
 * ## The division that matters
 *
 * Browsing intent is the browser's to report — it is the only thing that knows
 * a section came into view. **Money is not.** A payment is recorded from the
 * provider's verified callback, by the payment service, and the ingestion API
 * refuses a browser that claims one. Otherwise anybody with `curl` could
 * manufacture revenue in the owner's dashboard, and the dashboard would be
 * worse than having none.
 */

/** Events a browser may report. */
export const CLIENT_EVENT_TYPES = [
  "page_view",
  "section_view",
  "cta_click",
  "product_view",
  "product_config_change",
  "cart_add",
  "cart_remove",
  "cart_view",
  "checkout_start",
  "payment_method_select",
  /**
   * The download centre.
   *
   * Four separate names rather than one "download" event, because they are
   * four different facts and collapsing them would make the report claim
   * something it cannot know.
   *
   *   `download_request`  — the Download button was pressed. Intent.
   *   `download_redirect` — the visitor continued to the external host. The
   *                         last moment this application can observe.
   *   `document_open`     — a guide was opened or previewed.
   *   `document_download` — the Download PDF action was taken.
   *
   * None of them means a file arrived. Delivery happens on Google's servers
   * for a package, and in the browser's download manager for a PDF; neither
   * reports back, and a dashboard that counted a click as a completed
   * download would be quietly inflating the only number anybody checks.
   */
  "download_request",
  "download_redirect",
  "document_open",
  "document_download",
  "session_end",
] as const

/**
 * Events only the server may record. A browser sending one of these is
 * refused — not ignored, refused, so the attempt is visible.
 */
export const SERVER_EVENT_TYPES = [
  "payment_initiated",
  "payment_succeeded",
  "payment_failed",
  "order_created",
  "order_completed",
  "refund_processed",
] as const

export const ALL_EVENT_TYPES = [...CLIENT_EVENT_TYPES, ...SERVER_EVENT_TYPES] as const

export type ClientEventType = (typeof CLIENT_EVENT_TYPES)[number]
export type ServerEventType = (typeof SERVER_EVENT_TYPES)[number]
export type AnalyticsEventType = (typeof ALL_EVENT_TYPES)[number]

/** Events that carry a duration. Everything else must report zero. */
export const DURATION_EVENT_TYPES: readonly AnalyticsEventType[] = ["section_view", "page_view", "session_end"]

/**
 * The funnel, in order. Each stage is counted as *distinct sessions reaching
 * it*, never as raw events: one visitor refreshing checkout four times is one
 * person in the funnel, not four.
 */
export const FUNNEL_STAGES = [
  { key: "product_view", label: "Product viewed" },
  { key: "cart_add", label: "Added to bag" },
  { key: "checkout_start", label: "Checkout started" },
  { key: "payment_initiated", label: "Payment initiated" },
  { key: "payment_succeeded", label: "Payment successful" },
] as const

/** Only these may be kept from a query string. Everything else is discarded. */
export const ATTRIBUTION_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const

/**
 * A page path, with anything identifying removed.
 *
 * Query strings and fragments are dropped entirely rather than filtered: a
 * reset token, an e-mail address or an order token can all appear in one, and
 * a list of parameters to strip is a list somebody has to remember to update.
 * Dropping everything is the only version that stays correct.
 */
export function sanitisePath(input: string): string {
  if (!input) return "/"
  let path = input.split("#")[0]!.split("?")[0]!
  if (!path.startsWith("/")) path = `/${path}`
  // Order-token and id-bearing segments become a shape, so a report groups
  // them instead of listing one row per customer.
  path = path
    .replace(/\/orders\/[^/]+/g, "/orders/:token")
    .replace(/\/reset-password\/[^/]+/g, "/reset-password/:token")
    .replace(/\/invite\/[^/]+/g, "/invite/:token")
    .replace(/\/verify-email\/[^/]+/g, "/verify-email/:token")
  if (path.length > 300) path = path.slice(0, 300)
  return path.length > 1 ? path.replace(/\/+$/, "") || "/" : path
}

/** A stable identifier: lower-case, dotted, from the markup. Never generated. */
const identifier = z
  .string()
  .trim()
  .max(160)
  .regex(/^[a-z0-9][a-z0-9._:-]*$/, "must be a stable lower-case identifier such as home.hero")

/**
 * Event properties: a small, flat bag.
 *
 * Flat because nesting invites a form payload to be dropped in whole, and
 * small because an analytics beacon is not a place to put anything that
 * matters. Strings are capped well below anything that could hold a message.
 */
const propertyValue = z.union([z.string().max(120), z.number().finite(), z.boolean()])

export const analyticsEventSchema = z
  .object({
    /** The browser's id for this event. The deduplication key. */
    id: z.string().trim().min(8).max(64),
    type: z.enum(CLIENT_EVENT_TYPES),
    path: z.string().max(400).transform(sanitisePath),
    targetId: identifier.optional().default(""),
    label: z.string().trim().max(200).optional().default(""),
    /** Engaged milliseconds. Capped: no single view is a whole working day. */
    engagedMs: z.number().int().min(0).max(4 * 60 * 60 * 1000).optional().default(0),
    properties: z.record(z.string().max(40), propertyValue).optional(),
    /** Browser clock, in epoch milliseconds. Clamped server-side. */
    at: z.number().int().positive(),
  })
  .strict()

export type AnalyticsEventInput = z.input<typeof analyticsEventSchema>

/** A session's facts, sent once when it begins. */
export const analyticsSessionSchema = z
  .object({
    landingPath: z.string().max(400).transform(sanitisePath),
    referrerDomain: z.string().trim().max(120).optional().default(""),
    utmSource: z.string().trim().max(60).optional().default(""),
    utmMedium: z.string().trim().max(60).optional().default(""),
    utmCampaign: z.string().trim().max(80).optional().default(""),
    device: z.enum(["desktop", "mobile", "tablet", "unknown"]).optional().default("unknown"),
    isReturning: z.boolean().optional().default(false),
  })
  .strict()

/**
 * One delivery.
 *
 * Batched because a click should not be a network request. Capped at 30 so a
 * malfunctioning page — or a crafted one — cannot post a megabyte.
 */
export const analyticsBatchSchema = z
  .object({
    sessionId: z.string().trim().min(16).max(64),
    visitorId: z.string().trim().min(16).max(64),
    session: analyticsSessionSchema.optional(),
    events: z.array(analyticsEventSchema).min(1).max(30),
  })
  .strict()

export type AnalyticsBatch = z.infer<typeof analyticsBatchSchema>

/** The largest body the ingestion route will read, before parsing. */
export const MAX_BATCH_BYTES = 24 * 1024
