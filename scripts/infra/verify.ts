/**
 * Verifies PostgreSQL and Redis through the application's own clients.
 *
 * Run: npm run infra:verify
 *
 * ## Why not `docker ps` or a health check
 *
 * A container reporting healthy proves the daemon inside it answered its own
 * probe on its own loopback. It says nothing about whether *this application*
 * can reach it: the published port may be wrong, the password may be stale,
 * TLS may be refused, the pool may be misconfigured. So every check here goes
 * through `getDb()` and `withRedis()` — the same code paths a request uses.
 *
 * ## What it is allowed to touch
 *
 * Nothing that belongs to the business. Writes happen either inside a
 * transaction that is rolled back, or to a single `rate_limits` row with a
 * reserved key that is deleted by exact key afterwards — that table is
 * transient operational state by design, with its own pruning job. Redis keys
 * all sit under a reserved prefix and are removed individually.
 *
 * It never truncates, never drops, never resets, and never deletes a row it
 * did not create.
 */
import { randomUUID } from "node:crypto"
import { sql } from "drizzle-orm"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const RUN = randomUUID().slice(0, 8)
const PROBE_KEY = `__infra-probe:${RUN}`

type Status = "pass" | "fail" | "skip"
const results: { area: string; check: string; status: Status; detail: string }[] = []

function record(area: string, check: string, status: Status, detail: string): void {
  results.push({ area, check, status, detail })
  const mark = status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "SKIP"
  console.log(`  [${mark}] ${check.padEnd(42)} ${detail}`)
}

async function attempt(area: string, check: string, run: () => Promise<string>): Promise<void> {
  try {
    record(area, check, "pass", await run())
  } catch (error) {
    record(area, check, "fail", error instanceof Error ? error.message : String(error))
  }
}

async function verifyPostgres(): Promise<void> {
  console.log("\n── PostgreSQL ──────────────────────────────────────────────")
  const { getDb, poolStats } = await import("@/lib/server/db/client")
  const { rateLimits } = await import("@/lib/server/db/schema")
  const { eq } = await import("drizzle-orm")
  const db = getDb()

  await attempt("postgres", "connection and round trip", async () => {
    const started = Date.now()
    await db.execute(sql`select 1`)
    return `${Date.now() - started}ms`
  })

  await attempt("postgres", "server identity", async () => {
    const result = await db.execute<{ db: string; version: string; user: string }>(
      sql`select current_database() as db, current_setting('server_version') as version, current_user as "user"`
    )
    const row = result.rows[0]
    return `${row?.db} on PostgreSQL ${row?.version} as ${row?.user}`
  })

  await attempt("postgres", "insert / read / update / delete", async () => {
    await db.insert(rateLimits).values({ key: PROBE_KEY, count: 1 })
    const [inserted] = await db.select().from(rateLimits).where(eq(rateLimits.key, PROBE_KEY))
    if (!inserted) throw new Error("the inserted row could not be read back")

    await db.update(rateLimits).set({ count: 2 }).where(eq(rateLimits.key, PROBE_KEY))
    const [updated] = await db.select().from(rateLimits).where(eq(rateLimits.key, PROBE_KEY))
    if (updated?.count !== 2) throw new Error("the update did not take")

    // Deleted by exact key, so nothing else can be caught by it.
    await db.delete(rateLimits).where(eq(rateLimits.key, PROBE_KEY))
    const remaining = await db.select().from(rateLimits).where(eq(rateLimits.key, PROBE_KEY))
    if (remaining.length !== 0) throw new Error("the probe row survived deletion")
    return "round trip complete, probe row removed"
  })

  await attempt("postgres", "transaction rollback", async () => {
    const key = `${PROBE_KEY}:tx`
    try {
      await db.transaction(async (tx) => {
        await tx.insert(rateLimits).values({ key, count: 1 })
        throw new Error("deliberate rollback")
      })
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "deliberate rollback") throw error
    }
    const survived = await db.select().from(rateLimits).where(eq(rateLimits.key, key))
    if (survived.length > 0) {
      await db.delete(rateLimits).where(eq(rateLimits.key, key))
      throw new Error("a rolled-back insert was still committed")
    }
    return "an aborted transaction left nothing behind"
  })

  await attempt("postgres", "foreign keys enforced", async () => {
    const { orderItems } = await import("@/lib/server/db/schema")
    try {
      await db.insert(orderItems).values({
        orderId: randomUUID(),
        productSlug: "__infra-probe",
        productTitle: "probe",
        unitAmount: 0,
        lineSubtotal: 0,
      })
    } catch (error) {
      // Drizzle wraps the driver error, so the SQLSTATE is on the cause.
      // 23503 is foreign_key_violation; matching on the code rather than on
      // message text keeps this from passing for an unrelated failure.
      const cause = (error as { cause?: { code?: string; constraint?: string } }).cause
      if (cause?.code === "23503") {
        return `an orphan order item was refused (${cause.constraint ?? "foreign key"})`
      }
      throw error
    }
    throw new Error("an order item with no order was accepted")
  })

  await attempt("postgres", "migration ledger", async () => {
    const { readFileSync } = await import("node:fs")
    const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")) as { entries: unknown[] }
    const applied = await db.execute<{ count: number }>(
      sql`select count(*)::int as count from drizzle.__drizzle_migrations`
    )
    const count = applied.rows[0]?.count ?? 0
    if (count !== journal.entries.length) {
      throw new Error(`${count} applied but ${journal.entries.length} in the journal — run npm run db:migrate`)
    }
    return `${count} migrations, all applied and in order`
  })

  await attempt("postgres", "pool reuse", async () => {
    // Several concurrent queries should share the pool rather than opening a
    // connection each.
    await Promise.all(Array.from({ length: 8 }, () => db.execute(sql`select pg_sleep(0.05)`)))
    const stats = poolStats()
    if (!stats) throw new Error("no pool was created")
    if (stats.total > stats.max) throw new Error(`pool exceeded its ceiling: ${stats.total} > ${stats.max}`)
    return `${stats.total} client(s) for 8 concurrent queries, ceiling ${stats.max}, ${stats.waiting} waiting`
  })
}

async function verifyRedis(): Promise<void> {
  console.log("\n── Redis ───────────────────────────────────────────────────")
  const { isRedisConfigured, withRedis } = await import("@/lib/server/redis")

  if (!isRedisConfigured()) {
    record("redis", "configuration", "skip", "REDIS_URL is not set; the application would use PostgreSQL throughout")
    return
  }

  await attempt("redis", "PING through the app client", async () => {
    const started = Date.now()
    const pong = await withRedis((redis) => redis.ping())
    if (pong !== "PONG") throw new Error(`expected PONG, received ${String(pong)}`)
    return `${Date.now() - started}ms`
  })

  await attempt("redis", "server identity", async () => {
    const info = await withRedis((redis) => redis.info("server"))
    if (!info) throw new Error("INFO returned nothing")
    const version = /redis_version:(\S+)/.exec(info)?.[1] ?? "unknown"
    const mode = /maxmemory_policy:(\S+)/.exec((await withRedis((r) => r.info("memory"))) ?? "")?.[1]
    return `Redis ${version}${mode ? `, eviction ${mode}` : ""}`
  })

  await attempt("redis", "SET / GET / TTL", async () => {
    const key = `${PROBE_KEY}:value`
    await withRedis((redis) => redis.set(key, "probe", "EX", 30))
    const value = await withRedis((redis) => redis.get(key))
    if (value !== "probe") throw new Error("the value did not read back")
    const ttl = await withRedis((redis) => redis.ttl(key))
    if (typeof ttl !== "number" || ttl <= 0 || ttl > 30) throw new Error(`TTL was ${String(ttl)}`)
    await withRedis((redis) => redis.del(key))
    return `value stored and expiring in ${ttl}s, then removed`
  })

  await attempt("redis", "cache-aside serves the second read", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    const key = `${PROBE_KEY}:aside`
    let loads = 0
    const load = async () => {
      loads += 1
      return { probe: RUN }
    }
    const first = await cacheAside(key, { ttlSeconds: 30, tags: [`__probe:${RUN}`] }, load)
    const second = await cacheAside(key, { ttlSeconds: 30, tags: [`__probe:${RUN}`] }, load)
    if (first.probe !== second.probe) throw new Error("the two reads disagreed")
    if (loads !== 1) throw new Error(`the loader ran ${loads} times; the second read should have been served from cache`)
    return "one load, two reads"
  })

  await attempt("redis", "concurrent misses do not stampede", async () => {
    const { cacheAside } = await import("@/lib/server/cache")
    const key = `${PROBE_KEY}:stampede`
    let loads = 0
    const slowLoad = async () => {
      loads += 1
      await new Promise((resolve) => setTimeout(resolve, 300))
      return { probe: RUN }
    }
    await Promise.all(
      Array.from({ length: 10 }, () => cacheAside(key, { ttlSeconds: 30, tags: [`__probe:${RUN}`] }, slowLoad))
    )
    await withRedis((redis) => redis.del(`cache:v1:${key}`))
    if (loads > 1) throw new Error(`${loads} concurrent misses each ran the loader`)
    return `10 concurrent misses, ${loads} load`
  })

  await attempt("redis", "tag invalidation removes the entry", async () => {
    const { cacheAside, invalidateCacheTags } = await import("@/lib/server/cache")
    const key = `${PROBE_KEY}:invalidate`
    const tag = `__probe:${RUN}`
    let loads = 0
    const load = async () => {
      loads += 1
      return { n: loads }
    }
    await cacheAside(key, { ttlSeconds: 30, tags: [tag] }, load)
    await invalidateCacheTags([tag])
    await cacheAside(key, { ttlSeconds: 30, tags: [tag] }, load)
    if (loads !== 2) throw new Error(`the loader ran ${loads} times; invalidation should have forced a reload`)
    await withRedis((redis) => redis.del(`cache:v1:${key}`))
    return "publish-time invalidation forces the next read to the database"
  })

  await attempt("redis", "rate limit is atomic under concurrency", async () => {
    const { hitRateLimit, clearRateLimit } = await import("@/lib/server/rate-limit")
    const key = `${PROBE_KEY}:limit`
    const rule = { limit: 3, windowSeconds: 60, blockSeconds: 60 }
    const outcomes = await Promise.all(Array.from({ length: 10 }, () => hitRateLimit(key, rule)))
    const allowed = outcomes.filter((outcome) => outcome.allowed).length
    await clearRateLimit(key)
    if (allowed !== rule.limit) throw new Error(`${allowed} of 10 concurrent attempts were allowed, expected ${rule.limit}`)
    return `exactly ${allowed} of 10 concurrent attempts admitted`
  })
}

async function cleanup(): Promise<void> {
  const { withRedis } = await import("@/lib/server/redis")
  // Only keys this run created, named individually; no pattern delete.
  await withRedis(async (redis) => {
    const keys = [
      `cache-tag:v1:__probe:${RUN}`,
      `${PROBE_KEY}:value`,
      `cache:v1:${PROBE_KEY}:aside`,
      `cache:v1:${PROBE_KEY}:stampede`,
      `cache:v1:${PROBE_KEY}:invalidate`,
    ]
    await redis.del(...keys)
  })
}

async function main(): Promise<void> {
  console.log("Verifying PostgreSQL and Redis through the application's own clients.")
  console.log("Writes are rolled back or removed by exact key. Nothing is truncated or reset.")

  await verifyPostgres()
  await verifyRedis()
  await cleanup()

  const failed = results.filter((entry) => entry.status === "fail")
  const skipped = results.filter((entry) => entry.status === "skip")
  console.log("\n── result ──────────────────────────────────────────────────")
  console.log(
    `  ${results.length - failed.length - skipped.length} passed, ${failed.length} failed, ${skipped.length} skipped`
  )

  const { closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  await closeRedis()
  await closeDb()

  process.exit(failed.length > 0 ? 1 : 0)
}

main().catch(async (error) => {
  console.error("\nverification failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
