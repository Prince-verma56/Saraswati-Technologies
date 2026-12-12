import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * Redis is pointed at a closed port BEFORE any server module reads the
 * configuration. Everything must keep working from PostgreSQL, and rate limits
 * must still be enforced (never fail open).
 */
process.env.REDIS_URL = "redis://:wrong@127.0.0.1:1/0"

describe("Redis unavailable", () => {
  it("falls back to the loader for cached reads", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    let loads = 0
    const started = Date.now()
    const first = await cacheAside("fallback-key", { ttlSeconds: 60, tags: ["x"] }, async () => ++loads)
    const second = await cacheAside("fallback-key", { ttlSeconds: 60, tags: ["x"] }, async () => ++loads)
    assert.deepEqual([first, second], [1, 2], "every read goes to the source of truth")
    assert.ok(Date.now() - started < 3000, "a dead Redis does not stall requests")
  })

  it("enforces rate limits in PostgreSQL", async () => {
    const { hitRateLimit, peekRateLimit } = await import("@/lib/server/rate-limit")
    const rule = { limit: 1, windowSeconds: 60, blockSeconds: 60 }
    assert.equal((await hitRateLimit("fallback:limit", rule)).allowed, true)
    assert.equal((await hitRateLimit("fallback:limit", rule)).allowed, false)
    assert.equal((await peekRateLimit("fallback:limit")).allowed, false)
    const { getDb } = await import("@/lib/server/db/client")
    const { rateLimits } = await import("@/lib/server/db/schema")
    const { eq } = await import("drizzle-orm")
    const [row] = await getDb().select().from(rateLimits).where(eq(rateLimits.key, "fallback:limit"))
    assert.ok(row?.blockedUntil, "the block is recorded in PostgreSQL")
  })
})

/**
 * Losing the cache is a degradation, not an outage. An instance that takes
 * itself out of rotation because Redis blinked turns a slow site into a dead
 * one, so readiness is deliberately indifferent to it.
 */
describe("readiness when Redis is gone", () => {
  it("reports the cache as degraded but keeps serving", async () => {
    const { readinessSnapshot } = await import("@/lib/server/services/readiness-probe")
    const snapshot = await readinessSnapshot()

    assert.equal(snapshot.cache, "degraded", "the loss is reported honestly")
    assert.equal(snapshot.database, "ok")
    assert.equal(snapshot.ready, true, "every Redis path has a PostgreSQL fallback, so the instance can still serve")
  })
})
