import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { analyticsBatchSchema, sanitisePath } from "@/lib/analytics/events"
import { getDb } from "@/lib/server/db/client"
import { analyticsEvents, analyticsSessions } from "@/lib/server/db/schema"

/**
 * Analytics, where being wrong is worse than being absent.
 *
 * A dashboard that over-counts gets acted on. A privacy leak cannot be taken
 * back. These cover the places where either could happen.
 */

const context = {
  classification: "visitor" as const,
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36",
  browser: "Chrome",
  os: "Windows",
  device: "desktop" as const,
  ownHost: "localhost:3000",
}

const makeEvent = (overrides: Record<string, unknown> = {}) => ({
  id: randomUUID().replace(/-/g, ""),
  type: "page_view",
  path: "/",
  at: Date.now(),
  ...overrides,
})

const makeBatch = (overrides: Record<string, unknown> = {}) => ({
  sessionId: randomUUID().replace(/-/g, ""),
  visitorId: randomUUID().replace(/-/g, ""),
  events: [makeEvent()],
  ...overrides,
})

describe("paths are stripped before anything is believed", () => {
  it("drops the query string entirely rather than filtering it", () => {
    // A reset token, an e-mail address and an order token can all appear in a
    // query string. A list of parameters to strip is a list somebody has to
    // remember to update; dropping all of it is the version that stays correct.
    assert.equal(sanitisePath("/reset-password?token=secret-value"), "/reset-password")
    assert.equal(sanitisePath("/search?q=my+private+question"), "/search")
    assert.equal(sanitisePath("/checkout#card-details"), "/checkout")
  })

  it("collapses identifying segments into a shape", () => {
    assert.equal(sanitisePath("/orders/abc123def456"), "/orders/:token")
    assert.equal(sanitisePath("/verify-email/9f8e7d"), "/verify-email/:token")
  })

  it("normalises the root and trailing slashes", () => {
    assert.equal(sanitisePath(""), "/")
    assert.equal(sanitisePath("/products/"), "/products")
    assert.equal(sanitisePath("products"), "/products")
  })
})

describe("the ingestion schema refuses what it should", () => {
  it("rejects an unknown property rather than storing it", () => {
    const result = analyticsBatchSchema.safeParse(makeBatch({ somethingElse: "value" }))
    assert.equal(result.success, false)
  })

  it("rejects an event type a browser may not claim", () => {
    const result = analyticsBatchSchema.safeParse(makeBatch({ events: [makeEvent({ type: "payment_succeeded" })] }))
    assert.equal(result.success, false, "money is never the browser's to report")
  })

  it("caps the batch so one page cannot post a megabyte", () => {
    const events = Array.from({ length: 40 }, () => makeEvent())
    assert.equal(analyticsBatchSchema.safeParse(makeBatch({ events })).success, false)
  })

  it("refuses a section identifier that is not stable", () => {
    // React-generated ids change between renders and would make every build a
    // new section in the reports.
    assert.equal(analyticsBatchSchema.safeParse(makeBatch({ events: [makeEvent({ type: "section_view", targetId: ":r3:" })] })).success, false)
    assert.equal(analyticsBatchSchema.safeParse(makeBatch({ events: [makeEvent({ type: "section_view", targetId: "home.hero" })] })).success, true)
  })

  it("caps an engagement duration at something a human could produce", () => {
    const tooLong = analyticsBatchSchema.safeParse(
      makeBatch({ events: [makeEvent({ type: "section_view", targetId: "home.hero", engagedMs: 99_999_999 })] })
    )
    assert.equal(tooLong.success, false)
  })

  it("refuses an oversized property value", () => {
    const result = analyticsBatchSchema.safeParse(
      makeBatch({ events: [makeEvent({ properties: { note: "x".repeat(400) } })] })
    )
    assert.equal(result.success, false, "a beacon is not a place to put a message")
  })
})

describe("ingestion", () => {
  it("refuses a browser that claims a payment", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const result = await ingestBatch(makeBatch({ events: [makeEvent({ type: "payment_succeeded" })] }), context)
    assert.equal(result.ok, false)
    assert.equal(result.ok === false && result.reason, "forbidden_type")
  })

  it("stores an event once however many times it is delivered", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const batch = makeBatch({ session: { landingPath: "/", device: "desktop" } })

    const first = await ingestBatch(batch, context)
    const second = await ingestBatch(batch, context)

    assert.equal(first.ok && first.accepted, 1)
    assert.equal(second.ok && second.accepted, 0, "a replayed beacon must not double-count")
    assert.equal(second.ok && second.duplicates, 1)

    const stored = await getDb()
      .select()
      .from(analyticsEvents)
      .where(eq(analyticsEvents.eventId, batch.events[0]!.id))
    assert.equal(stored.length, 1, "one delivery, one row")
  })

  it("records the session's origin once and does not let a later batch rewrite it", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const sessionId = randomUUID().replace(/-/g, "")
    const visitorId = randomUUID().replace(/-/g, "")

    await ingestBatch(
      { sessionId, visitorId, session: { landingPath: "/products", device: "mobile" }, events: [makeEvent({ path: "/products" })] },
      context
    )
    await ingestBatch(
      { sessionId, visitorId, session: { landingPath: "/contact", device: "desktop" }, events: [makeEvent({ path: "/contact" })] },
      context
    )

    const [session] = await getDb().select().from(analyticsSessions).where(eq(analyticsSessions.id, sessionId))
    assert.equal(session?.landingPath, "/products", "a visitor who arrives then navigates still arrived where they arrived")
  })

  it("takes the device from the server, not from the batch", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const sessionId = randomUUID().replace(/-/g, "")
    await ingestBatch(
      {
        sessionId,
        visitorId: randomUUID().replace(/-/g, ""),
        // The browser claims mobile; the context says desktop.
        session: { landingPath: "/", device: "mobile" },
        events: [makeEvent()],
      },
      context
    )
    const [session] = await getDb().select().from(analyticsSessions).where(eq(analyticsSessions.id, sessionId))
    assert.equal(session?.device, "desktop", "the browser may say whatever it likes")
  })

  it("clamps a timestamp from a wildly wrong clock", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const event = makeEvent({ at: Date.now() + 5 * 365 * 24 * 60 * 60 * 1000 })
    await ingestBatch(makeBatch({ events: [event], session: { landingPath: "/", device: "desktop" } }), context)

    const [stored] = await getDb().select().from(analyticsEvents).where(eq(analyticsEvents.eventId, event.id))
    assert.ok(stored, "a wrong clock is not a reason to lose the event")
    assert.ok(
      stored!.occurredAt.getTime() < Date.now() + 60_000,
      "an event dated 2031 would distort every chart with a date axis"
    )
  })
})

describe("traffic classification", () => {
  it("recognises agents that announce themselves", async () => {
    const { looksLikeBot } = await import("@/lib/server/analytics/classify")
    assert.equal(looksLikeBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true)
    assert.equal(looksLikeBot("curl/8.4.0"), true)
    assert.equal(looksLikeBot("Mozilla/5.0 HeadlessChrome/130.0"), true)
    assert.equal(looksLikeBot(null), true, "no user-agent at all is not a browser")
  })

  it("treats an unrecognised agent as a person", async () => {
    const { looksLikeBot } = await import("@/lib/server/analytics/classify")
    // A false positive silently removes a real visitor from every report and
    // nobody notices, so the check is deliberately conservative.
    assert.equal(looksLikeBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/604.1"), false)
  })

  it("labels excluded traffic rather than discarding it", async () => {
    const { classifyTraffic } = await import("@/lib/server/analytics/classify")
    const settings = { excludeAdmins: true, excludeLocalhost: true, excludePreview: true, excludeBots: true }
    assert.equal(
      classifyTraffic({ userAgent: "Chrome/130", isStaff: true, isLocalhost: false, isPreview: false, settings }),
      "internal"
    )
    assert.equal(
      classifyTraffic({ userAgent: "Googlebot", isStaff: false, isLocalhost: false, isPreview: false, settings }),
      "bot"
    )
  })

  it("reads a campaign before a referrer", async () => {
    const { classifySource } = await import("@/lib/server/analytics/classify")
    assert.equal(classifySource({ referrerDomain: "google.com", utmSource: "", utmMedium: "", utmCampaign: "" }), "search")
    assert.equal(classifySource({ referrerDomain: "", utmSource: "", utmMedium: "", utmCampaign: "" }), "direct")
    assert.equal(classifySource({ referrerDomain: "linkedin.com", utmSource: "", utmMedium: "", utmCampaign: "" }), "social")
    assert.equal(
      classifySource({ referrerDomain: "google.com", utmSource: "newsletter", utmMedium: "", utmCampaign: "" }),
      "campaign",
      "a tagged link is the one case where the owner has told us the answer"
    )
  })

  it("keeps only the host of a referrer", async () => {
    const { referrerHost } = await import("@/lib/server/analytics/classify")
    // A referring path can carry somebody's search query.
    assert.equal(referrerHost("https://www.google.com/search?q=private+question", "example.com"), "google.com")
    assert.equal(referrerHost("https://example.com/products", "example.com"), "", "our own pages are not referrers")
  })
})

describe("date ranges are resolved in the reporting timezone", () => {
  it("puts an early-morning visit in the right local day", async () => {
    const { resolveRange } = await import("@/lib/server/analytics/ranges")
    // 20:30 UTC is 02:00 the next day in Kolkata. A naive boundary would file
    // this morning's traffic under yesterday.
    const now = new Date("2026-12-11T20:30:00Z")
    const today = resolveRange("today", "Asia/Kolkata", now)

    const localStart = today.from.toLocaleString("en-CA", { timeZone: "Asia/Kolkata" })
    assert.ok(localStart.startsWith("2026-12-12"), `today should start on 12 December locally, got ${localStart}`)
    assert.ok(today.from.getTime() <= now.getTime(), "now must fall inside today")
    assert.ok(today.to.getTime() > now.getTime())
  })

  it("compares against a window of equal length", async () => {
    const { resolveRange, previousRange } = await import("@/lib/server/analytics/ranges")
    const range = resolveRange("7d", "Asia/Kolkata", new Date("2026-12-11T06:00:00Z"))
    const previous = previousRange(range)
    assert.equal(
      previous.to.getTime(),
      range.from.getTime(),
      "the comparison window ends exactly where this one starts"
    )
    assert.equal(previous.to.getTime() - previous.from.getTime(), range.to.getTime() - range.from.getTime())
  })

  it("refuses to invent growth from nothing", async () => {
    const { growth } = await import("@/lib/server/analytics/ranges")
    assert.equal(growth(5, 0), null, "zero to five is not a percentage increase")
    assert.equal(growth(120, 100), 20)
    assert.equal(growth(80, 100), -20)
  })
})

describe("reports count the right thing", () => {
  it("counts funnel stages in sessions, never in events", async () => {
    const { ingestBatch } = await import("@/lib/server/analytics/ingest")
    const { conversionFunnel } = await import("@/lib/server/analytics/reports")

    const sessionId = randomUUID().replace(/-/g, "")
    const visitorId = randomUUID().replace(/-/g, "")
    const from = new Date(Date.now() - 60_000)
    const to = new Date(Date.now() + 60_000)

    const before = await conversionFunnel({ range: { from, to, label: "probe" } })
    const baseline = before.find((stage) => stage.key === "checkout_start")?.sessions ?? 0

    // One visitor refreshing checkout three times is one person at that stage.
    await ingestBatch(
      {
        sessionId,
        visitorId,
        session: { landingPath: "/checkout", device: "desktop" },
        events: [
          makeEvent({ type: "checkout_start", path: "/checkout" }),
          makeEvent({ type: "checkout_start", path: "/checkout" }),
          makeEvent({ type: "checkout_start", path: "/checkout" }),
        ],
      },
      context
    )

    const after = await conversionFunnel({ range: { from, to, label: "probe" } })
    const stage = after.find((entry) => entry.key === "checkout_start")
    assert.equal(stage?.sessions, baseline + 1, "three refreshes are one person, or the funnel widens in the middle")
  })
})
