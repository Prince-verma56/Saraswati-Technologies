import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * The parts of the infrastructure that only show their value under load or
 * under failure — which is exactly when nobody is watching a dashboard.
 */

describe("the cache does not stampede when a popular key expires", () => {
  it("runs the loader once for many simultaneous misses", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    const key = `stampede:${Date.now()}`
    let loads = 0

    // Slow enough that every caller is genuinely in flight at the same time.
    // Without a lock each one would run this query.
    const load = async () => {
      loads += 1
      await new Promise((resolve) => setTimeout(resolve, 250))
      return { value: "loaded" }
    }

    const results = await Promise.all(
      Array.from({ length: 12 }, () => cacheAside(key, { ttlSeconds: 30, tags: ["stampede-probe"] }, load))
    )

    assert.equal(loads, 1, "a cache expiry must not become twelve database queries")
    for (const result of results) {
      assert.deepEqual(result, { value: "loaded" }, "every caller gets the value, not just the one that loaded it")
    }
  })

  it("still answers every caller when the loader outlasts the wait", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    const key = `stampede-slow:${Date.now()}`
    let loads = 0

    // Longer than a waiter is willing to wait. The point is that the waiters
    // load it themselves rather than hanging: duplicated work is a cost, a
    // hung page is a fault.
    const load = async () => {
      loads += 1
      await new Promise((resolve) => setTimeout(resolve, 2_400))
      return { value: "slow" }
    }

    const results = await Promise.all(
      Array.from({ length: 3 }, () => cacheAside(key, { ttlSeconds: 30, tags: ["stampede-probe"] }, load))
    )

    for (const result of results) assert.deepEqual(result, { value: "slow" })
    assert.ok(loads >= 1, "the value was produced")
    assert.ok(loads <= 3, "no caller was left waiting forever")
  })

  it("serves the second read from the cache", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    const key = `reuse:${Date.now()}`
    let loads = 0
    const load = async () => ({ n: ++loads })

    const first = await cacheAside(key, { ttlSeconds: 30, tags: ["reuse-probe"] }, load)
    const second = await cacheAside(key, { ttlSeconds: 30, tags: ["reuse-probe"] }, load)

    assert.deepEqual(first, second)
    assert.equal(loads, 1, "the second read never reached the database")
  })

  it("forces a reload once the tag is invalidated", async () => {
    const { cacheAside, invalidateCacheTags } = await import("@/lib/server/cache")
    const key = `invalidate:${Date.now()}`
    const tag = `invalidate-probe:${Date.now()}`
    let loads = 0
    const load = async () => ({ n: ++loads })

    await cacheAside(key, { ttlSeconds: 30, tags: [tag] }, load)
    await invalidateCacheTags([tag])
    await cacheAside(key, { ttlSeconds: 30, tags: [tag] }, load)

    assert.equal(loads, 2, "publishing must not leave the old version being served")
  })
})

describe("readiness is answered separately from liveness", () => {
  it("reports ready while PostgreSQL answers", async () => {
    const { readinessSnapshot } = await import("@/lib/server/services/readiness-probe")
    const snapshot = await readinessSnapshot()

    assert.equal(snapshot.database, "ok")
    assert.equal(snapshot.ready, true)
    assert.ok(snapshot.databaseLatencyMs !== null && snapshot.databaseLatencyMs >= 0)
  })

  it("measures this instance's own pool rather than the whole server", async () => {
    const { getDb, poolStats } = await import("@/lib/server/db/client")
    const { sql } = await import("drizzle-orm")
    await getDb().execute(sql`select 1`)

    const stats = poolStats()
    assert.ok(stats, "a pool exists once a query has run")
    assert.ok(stats.total <= stats.max, "the pool never exceeds its configured ceiling")
    assert.ok(stats.idle <= stats.total)
    assert.equal(typeof stats.waiting, "number")
  })

  it("carries nothing that could identify the host", async () => {
    const { readinessSnapshot } = await import("@/lib/server/services/readiness-probe")
    const snapshot = await readinessSnapshot()
    const serialised = JSON.stringify(snapshot)

    // The endpoint returns words and numbers. A hostname, password or driver
    // string appearing here would reach anybody who can curl the site.
    const url = process.env.DATABASE_URL ?? ""
    if (url) {
      const { password, hostname } = new URL(url)
      if (password) assert.ok(!serialised.includes(password), "the readiness snapshot leaked a password")
      if (hostname && hostname !== "127.0.0.1") {
        assert.ok(!serialised.includes(hostname), "the readiness snapshot leaked a hostname")
      }
    }
  })
})
