import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq, sql } from "drizzle-orm"
import { sanitizeAuditMetadata } from "@/lib/server/audit"
import { cacheAside, invalidateCacheTags } from "@/lib/server/cache"
import { csvCell, toCsv } from "@/lib/server/csv"
import { getDb } from "@/lib/server/db/client"
import { auditLogs, enquiries, enquiryNotes } from "@/lib/server/db/schema"
import { DEFAULT_SERVICE_PRICING_INPUT } from "@/lib/admin/validation/pricing"
import { assertSafeSvg, processUpload, sniffMime } from "@/lib/server/media-validation"
import { hitRateLimit, peekRateLimit } from "@/lib/server/rate-limit"
import { withRedis } from "@/lib/server/redis"
import { addEnquiryNote, changeEnquiryStatus, exportEnquiriesCsv, getEnquiryDetail, listEnquiries, submitPublicEnquiry } from "@/lib/server/services/enquiry-service"
import { deleteMedia, getMediaDetail, uploadMedia } from "@/lib/server/services/media-service"
import { createService } from "@/lib/server/services/service-catalog"
import { saveSeo } from "@/lib/server/services/seo-service"
import sharp from "sharp"
import { createAdmin, noRequest, rejectsWith } from "./helpers"

const enquiry = (overrides = {}) => ({
  fullName: "Priya Sharma",
  email: "priya@example.test",
  phone: "+91 98765 43210",
  company: "Example Pvt Ltd",
  interest: "SAP S/4HANA hosting",
  message: "We need a sandbox for 20 consultants.",
  sourcePage: "/contact",
  ...overrides,
})

describe("enquiries", () => {
  it("stores real submissions; the honeypot stores nothing; personal data stays out of the audit log", async () => {
    const before = await getDb().select({ id: enquiries.id }).from(enquiries)
    assert.deepEqual(await submitPublicEnquiry({ ...enquiry(), website: "http://spam.example" }, { ip: "192.0.2.1", userAgent: null }), { reference: null })
    assert.equal((await getDb().select({ id: enquiries.id }).from(enquiries)).length, before.length)
    const { reference } = await submitPublicEnquiry(enquiry(), { ip: "192.0.2.2", userAgent: null })
    assert.match(reference ?? "", /^ENQ-\d{6}$/)
    const logs = await getDb().select().from(auditLogs).where(eq(auditLogs.action, "enquiry.received"))
    const serialised = JSON.stringify(logs)
    assert.ok(!serialised.includes("priya@example.test") && !serialised.includes("sandbox for 20"), "no e-mail or message in audit records")
  })

  it("rate-limits repeated submissions from one address", async () => {
    const request = { ip: "192.0.2.99", userAgent: null }
    for (let i = 0; i < 5; i++) await submitPublicEnquiry(enquiry({ email: `bulk${i}@example.test` }), request)
    await rejectsWith(submitPublicEnquiry(enquiry(), request), "rate_limited")
  })

  it("tracks status history and keeps internal notes out of the audit log", async () => {
    const admin = await createAdmin("editor")
    const { reference } = await submitPublicEnquiry(enquiry({ fullName: "Status Test" }), { ip: "192.0.2.3", userAgent: null })
    const { items } = await listEnquiries({ q: reference ?? "" }, 1, 10)
    assert.equal(items.length, 1)
    const id = items[0].id
    await changeEnquiryStatus(admin, id, "in_progress")
    await changeEnquiryStatus(admin, id, "closed")
    await addEnquiryNote(admin, id, "Customer asked for a call on Monday — confidential")
    const detail = await getEnquiryDetail(id)
    assert.deepEqual(detail!.events.map((event) => event.toStatus), ["new", "in_progress", "closed"])
    assert.equal(detail!.enquiry.closedAt !== null, true)
    const noteLogs = await getDb().select().from(auditLogs).where(eq(auditLogs.action, "enquiry.note_added"))
    assert.ok(!JSON.stringify(noteLogs).includes("confidential"))
    assert.equal((await getDb().select().from(enquiryNotes).where(eq(enquiryNotes.enquiryId, id))).length, 1)
  })

  it("exports filtered CSV safely: quoting, formula neutralisation, Unicode, no notes", async () => {
    const admin = await createAdmin("super")
    await submitPublicEnquiry(enquiry({ fullName: '=HYPERLINK("http://evil.example","x")', company: "Kāśī \"Quoted\", Ltd", email: "csv@example.test" }), { ip: "192.0.2.4", userAgent: null })
    const { csv, count } = await exportEnquiriesCsv(admin, { q: "csv@example.test" }, noRequest)
    assert.equal(count, 1)
    assert.ok(csv.startsWith("﻿"), "UTF-8 BOM for spreadsheet Unicode")
    assert.ok(csv.includes(`"'=HYPERLINK(""http://evil.example"",""x"")"`), "formula prefixed and quotes doubled")
    assert.ok(csv.includes(`"Kāśī ""Quoted"", Ltd"`))
    assert.ok(!csv.includes("Internal"), "no internal columns")
    const [log] = await getDb().select().from(auditLogs).where(eq(auditLogs.action, "enquiry.exported")).orderBy(sql`id desc`).limit(1)
    assert.ok(!JSON.stringify(log).includes("csv@example.test"), "the export is audited without its contents")
    assert.equal(csvCell("@SUM(A1)"), `"'@SUM(A1)"`)
    assert.equal(csvCell("-2+3"), `"'-2+3"`)
    assert.equal(toCsv(["a"], [["b"]]), '﻿"a"\r\n"b"\r\n')
  })
})

describe("media", () => {
  const png = () => sharp({ create: { width: 64, height: 48, channels: 3, background: "#176bff" } }).png().toBuffer()

  it("identifies files by signature and rejects disguised or oversized files", async () => {
    assert.equal(sniffMime(await png()), "image/png")
    assert.equal(sniffMime(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), "image/svg+xml")
    assert.equal(sniffMime(Buffer.from("MZ\x90\x00 not an image")), null)
    await assert.rejects(processUpload(await png(), "image/jpeg", 1024 * 1024), /do not match/)
    await assert.rejects(processUpload(Buffer.from("GIF89a....."), "image/gif", 1024 * 1024), /Only PNG/)
    await assert.rejects(processUpload(await png(), "image/png", 10), /larger than/)
    const ok = await processUpload(await png(), "image/png", 1024 * 1024)
    assert.deepEqual([ok.width, ok.height, ok.mime], [64, 48, "image/png"])
  })

  it("rejects scriptable SVG and accepts plain vector artwork", () => {
    assert.throws(() => assertSafeSvg(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), /scripts/)
    assert.throws(() => assertSafeSvg(Buffer.from('<svg onload="alert(1)"></svg>')), /event handler/)
    assert.throws(() => assertSafeSvg(Buffer.from('<svg><a href="https://evil.example">x</a></svg>')), /external references/)
    assert.throws(() => assertSafeSvg(Buffer.from('<!DOCTYPE svg [<!ENTITY x "y">]><svg/>')), /entity/)
    assert.deepEqual(assertSafeSvg(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40" fill="#176bff"/></svg>')), { width: 120, height: 40 })
  })

  it("uploads to storage and protects referenced assets from deletion", async () => {
    const admin = await createAdmin("super")
    const file = new File([new Uint8Array(await png())], "Hero Banner.png", { type: "image/png" })
    const asset = await uploadMedia(admin, file, { altText: "Blue banner", category: "banners" })
    assert.match(asset.url, new RegExp(`^/media/${asset.id}/1/Hero-Banner\\.png$`))
    await createService(admin, {
      title: "Uses the banner",
      slug: `uses-banner-${Date.now()}`,
      category: "",
      shortDescription: "",
      fullDescription: "",
      coverImageId: asset.id,
      pricing: DEFAULT_SERVICE_PRICING_INPUT,
      gallery: [],
      keyFeatures: [],
      technicalScope: [],
      layout: "split",
    })
    assert.equal((await getMediaDetail(asset.id))!.usages.length, 1)
    await rejectsWith(deleteMedia(admin, asset.id), "conflict", /used in 1 place/)
    const unused = await uploadMedia(admin, new File([new Uint8Array(await png())], "spare.png", { type: "image/png" }), { altText: "", category: "general" })
    await deleteMedia(admin, unused.id)
    assert.equal(await getMediaDetail(unused.id), null)
  })
})

describe("audit log integrity", () => {
  it("rejects UPDATE, DELETE and TRUNCATE at the database level", async () => {
    const db = getDb()
    await db.insert(auditLogs).values({ action: "test.probe", entityType: "test", summary: "probe" })
    // Drizzle wraps the PostgreSQL error; the trigger's message is on `cause`.
    const rejectedByTrigger = (error: unknown) => /append-only/.test(String((error as { cause?: { message?: string } }).cause?.message ?? error))
    await assert.rejects(db.execute(sql`UPDATE audit_logs SET summary = 'tampered'`), rejectedByTrigger)
    await assert.rejects(db.execute(sql`DELETE FROM audit_logs`), rejectedByTrigger)
    await assert.rejects(db.execute(sql`TRUNCATE audit_logs`), rejectedByTrigger)
    const [probe] = await db.select().from(auditLogs).where(eq(auditLogs.action, "test.probe"))
    assert.equal(probe.summary, "probe", "the record is unchanged")
  })

  it("redacts secrets and message content from metadata", () => {
    const clean = sanitizeAuditMetadata({ password: "hunter2", sessionToken: "abc", apiKey: "k", message: "private", fields: ["title"], nested: { secret: "s", ok: 1 } })
    assert.equal(clean.password, "[redacted]")
    assert.equal(clean.sessionToken, "[redacted]")
    assert.equal(clean.apiKey, "[redacted]")
    assert.equal(clean.message, "[redacted]")
    assert.deepEqual(clean.fields, ["title"])
    assert.deepEqual(clean.nested, { secret: "[redacted]", ok: 1 })
  })
})

describe("SEO", () => {
  it("validates canonicals and protects primary pages from accidental noindex", async () => {
    const admin = await createAdmin("super")
    const base = { targetType: "page" as const, targetKey: "home", metaTitle: "Enterprise SAP hosting", metaDescription: "", canonicalUrl: "", ogTitle: "", ogDescription: "", ogImageId: null, robotsIndex: true, robotsFollow: true, structuredData: "", confirmNoindex: false }
    await rejectsWith(saveSeo(admin, { ...base, robotsIndex: false }), "invalid", /Confirm/)
    await saveSeo(admin, { ...base, robotsIndex: false, confirmNoindex: true })
    await assert.rejects(saveSeo(admin, { ...base, canonicalUrl: "javascript:alert(1)" }))
    await assert.rejects(saveSeo(admin, { ...base, canonicalUrl: "http://insecure.example/x" }))
    const result = await saveSeo(admin, { ...base, canonicalUrl: "/", structuredData: '{"@context":"https://schema.org","@type":"Organization"}' })
    assert.ok(Array.isArray(result.warnings))
  })
})

describe("Redis cache and rate limiting", () => {
  it("serves cache-aside reads and invalidates by tag", async () => {
    let loads = 0
    const loader = async () => ({ value: ++loads })
    const key = `test-key-${Date.now()}`
    const first = await cacheAside(key, { ttlSeconds: 60, tags: ["test-tag"] }, loader)
    const second = await cacheAside(key, { ttlSeconds: 60, tags: ["test-tag"] }, loader)
    const redisUp = (await withRedis((redis) => redis.ping())) === "PONG"
    if (redisUp) assert.deepEqual(second, first, "second read comes from Redis")
    await invalidateCacheTags(["test-tag"])
    const third = await cacheAside(key, { ttlSeconds: 60, tags: ["test-tag"] }, loader)
    assert.notDeepEqual(third, first, "invalidation forces a fresh load")
    const ttl = redisUp ? await withRedis((redis) => redis.ttl(`cache:v1:${key}`)) : null
    if (redisUp) assert.ok(ttl !== null && ttl > 0 && ttl <= 60, "entries expire")
  })

  it("blocks after the limit and reports the block on peek", async () => {
    const key = `test:${Date.now()}`
    const rule = { limit: 2, windowSeconds: 60, blockSeconds: 120 }
    assert.equal((await hitRateLimit(key, rule)).allowed, true)
    assert.equal((await hitRateLimit(key, rule)).allowed, true)
    const third = await hitRateLimit(key, rule)
    assert.deepEqual(third, { allowed: false, retryAfterSeconds: 120 })
    assert.equal((await peekRateLimit(key)).allowed, false)
  })
})
