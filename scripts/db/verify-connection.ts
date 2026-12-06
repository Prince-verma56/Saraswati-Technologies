/**
 * Verifies that the configured DATABASE_URL and REDIS_URL are reachable and
 * behave correctly (`npx tsx --conditions=react-server scripts/db/verify-connection.ts`).
 *
 * Point it at any environment by exporting DATABASE_URL / REDIS_URL for the
 * single command; with no overrides it checks the local Docker services.
 * It never prints a connection string, password or any other secret.
 *
 * Checks: server identity, Drizzle journal alignment with /drizzle, read paths
 * for every business-critical table, a write that is rolled back, constraint
 * enforcement, and Redis auth/TTL/atomic-counter behaviour.
 */
import { readdirSync } from "node:fs"
import path from "node:path"
import { sql } from "drizzle-orm"
import { closeDb, getDb } from "../../lib/server/db/client"
import { closeRedis, withRedis } from "../../lib/server/redis"
import { loadLocalEnv } from "../lib/load-env"

interface Check {
  name: string
  ok: boolean
  detail: string
}

const checks: Check[] = []
function record(name: string, ok: boolean, detail: string) {
  checks.push({ name, ok, detail })
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name.padEnd(34)} ${detail}`)
}

/** Host and port only: enough to prove which server answered, never the credentials. */
function endpointOf(raw: string | undefined): string {
  if (!raw) return "(not configured)"
  try {
    const url = new URL(raw)
    return `${url.hostname}:${url.port || "default"}${url.pathname}`
  } catch {
    return "(unparseable)"
  }
}

async function verifyPostgres() {
  console.log(`\nPostgreSQL  ->  ${endpointOf(process.env.DATABASE_URL)}`)
  const db = getDb()

  const identity = await db.execute<{ version: string; db: string; ssl: boolean | null }>(sql`
    SELECT current_setting('server_version') AS version,
           current_database() AS db,
           (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) AS ssl
  `)
  const row = identity.rows[0]
  record("server reachable", true, `PostgreSQL ${row.version}, database "${row.db}", ssl=${row.ssl ?? "unknown"}`)

  // Drizzle journal must already contain every migration file on disk, so a
  // restored database is never re-migrated or reset.
  const onDisk = readdirSync(path.resolve("drizzle"))
    .filter((file) => file.endsWith(".sql"))
    .length
  const applied = await db.execute<{ count: string }>(sql`SELECT count(*)::text AS count FROM drizzle.__drizzle_migrations`)
  const appliedCount = Number(applied.rows[0].count)
  record(
    "drizzle journal aligned",
    appliedCount === onDisk,
    `${appliedCount} applied / ${onDisk} migration files on disk${appliedCount === onDisk ? "" : " — PENDING MIGRATIONS"}`
  )

  const tables = await db.execute<{ count: string }>(sql`
    SELECT count(*)::text AS count FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname IN ('public', 'drizzle')
  `)
  record("table inventory", Number(tables.rows[0].count) === 28, `${tables.rows[0].count} tables`)

  // Read path across every table the Admin Control Center and public site need.
  const counts = await db.execute<Record<string, string>>(sql`
    SELECT (SELECT count(*)::text FROM admin_users)      AS admin_users,
           (SELECT count(*)::text FROM admin_roles)      AS admin_roles,
           (SELECT count(*)::text FROM admin_permissions) AS permissions,
           (SELECT count(*)::text FROM product_pricing)  AS product_pricing,
           (SELECT count(*)::text FROM services)         AS services,
           (SELECT count(*)::text FROM cms_pages)        AS cms_pages,
           (SELECT count(*)::text FROM cms_sections)     AS cms_sections,
           (SELECT count(*)::text FROM currencies)       AS currencies,
           (SELECT count(*)::text FROM currency_rates)   AS currency_rates,
           (SELECT count(*)::text FROM media_assets)     AS media_assets,
           (SELECT count(*)::text FROM audit_logs)       AS audit_logs,
           (SELECT count(*)::text FROM enquiries)        AS enquiries
  `)
  const c = counts.rows[0]
  const empty = Object.entries(c).filter(([key, value]) => value === "0" && key !== "enquiries")
  record(
    "business tables readable",
    empty.length === 0,
    Object.entries(c).map(([k, v]) => `${k}=${v}`).join(" ")
  )

  // Canonical financial records must survive the migration unchanged.
  const pricing = await db.execute<{ total: string; currencies: string }>(sql`
    SELECT coalesce(sum(price_amount), 0)::text AS total,
           string_agg(DISTINCT currency, ',') AS currencies
    FROM product_pricing
  `)
  record(
    "canonical INR pricing intact",
    pricing.rows[0].currencies === "INR",
    `sum=${pricing.rows[0].total} currencies=${pricing.rows[0].currencies}`
  )

  // Write + rollback: proves INSERT/UPDATE and transactions work without
  // leaving a test record behind.
  const probe = `verify-connection:${process.pid}:${Date.now()}`
  let wrote = false
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`INSERT INTO rate_limits (key, count, window_started_at) VALUES (${probe}, 1, now())`)
      const found = await tx.execute<{ count: string }>(sql`SELECT count(*)::text AS count FROM rate_limits WHERE key = ${probe}`)
      wrote = found.rows[0].count === "1"
      await tx.execute(sql`UPDATE rate_limits SET count = 2 WHERE key = ${probe}`)
      throw new Error("intentional rollback")
    })
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "intentional rollback") throw error
  }
  const leftover = await db.execute<{ count: string }>(sql`SELECT count(*)::text AS count FROM rate_limits WHERE key = ${probe}`)
  record(
    "write + transaction rollback",
    wrote && leftover.rows[0].count === "0",
    wrote ? "insert and update applied, rollback left no row" : "insert did not take effect"
  )

  // Constraints must still be enforced on the migrated database.
  let rejected = false
  try {
    await db.execute(sql`INSERT INTO admin_role_permissions (role_id, permission_key) VALUES (gen_random_uuid(), 'does.not.exist')`)
  } catch {
    rejected = true
  }
  record("foreign keys enforced", rejected, rejected ? "invalid reference rejected" : "INVALID ROW WAS ACCEPTED")

  // The audit trail is append-only; the guard trigger must have migrated too.
  let auditProtected = false
  try {
    await db.execute(sql`UPDATE audit_logs SET action = action WHERE id = (SELECT min(id) FROM audit_logs)`)
  } catch {
    auditProtected = true
  }
  record("audit log append-only", auditProtected, auditProtected ? "UPDATE blocked by trigger" : "AUDIT LOG IS MUTABLE")
}

async function verifyRedis() {
  console.log(`\nRedis       ->  ${endpointOf(process.env.REDIS_URL)}`)
  if (!process.env.REDIS_URL) {
    record("redis configured", false, "REDIS_URL not set — app falls back to PostgreSQL")
    return
  }

  const key = `verify:${process.pid}:${Date.now()}`
  const pong = await withRedis((redis) => redis.ping())
  record("auth + ping", pong === "PONG", pong ? `replied ${pong}` : "unreachable (falls back to PostgreSQL)")
  if (pong !== "PONG") return

  const roundTrip = await withRedis(async (redis) => {
    await redis.set(key, "value", "EX", 30)
    return redis.get(key)
  })
  record("write + read", roundTrip === "value", `read back ${roundTrip === "value" ? "correctly" : "WRONG VALUE"}`)

  const ttl = await withRedis((redis) => redis.ttl(key))
  record("ttl honoured", typeof ttl === "number" && ttl > 0 && ttl <= 30, `ttl=${ttl}s`)

  const counter = await withRedis(async (redis) => {
    const results = await Promise.all(Array.from({ length: 20 }, () => redis.incr(`${key}:counter`)))
    await redis.expire(`${key}:counter`, 30)
    return Math.max(...results)
  })
  record("atomic counter", counter === 20, `20 concurrent INCR reached ${counter}`)

  await withRedis((redis) => redis.del(key, `${key}:counter`))
  const gone = await withRedis((redis) => redis.exists(key))
  record("cleanup", gone === 0, gone === 0 ? "probe keys removed" : "probe keys remain")
}

async function main() {
  loadLocalEnv()
  console.log("Saraswati connection verification")
  try {
    await verifyPostgres()
    await verifyRedis()
  } finally {
    await closeDb()
    await closeRedis()
  }

  const failed = checks.filter((check) => !check.ok)
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`)
  if (failed.length > 0) {
    console.error(`FAILED: ${failed.map((check) => check.name).join(", ")}`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error("Verification failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
