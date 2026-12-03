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
