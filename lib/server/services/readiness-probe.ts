 import "server-only"
import { sql } from "drizzle-orm"
import { getDb, poolStats, type PoolStats } from "../db/client"
import { hasDatabase } from "../env"
import { isRedisConfigured, withRedis } from "../redis"

/**
 * Can this instance serve traffic?
 *
 * One measurement, shared by the public readiness endpoint and the admin
 * health page, so the two can never disagree about whether the site is up.
 * What differs is how much of it each is allowed to show.
 */

export type DependencyState = "ok" | "down" | "degraded" | "off"

export interface ReadinessSnapshot {
  ready: boolean
  database: DependencyState
  cache: DependencyState
  /** Round-trip of the probe query, for the admin view. */
  databaseLatencyMs: number | null
  cacheLatencyMs: number | null
  pool: PoolStats | null
  checkedAt: Date
}

/**
 * How long a cached verdict is reused.
 *
 * A readiness endpoint is polled, often every few seconds by several probes at
 * once. Running a query per poll turns monitoring into load. Two seconds is
 * short enough that a real outage is noticed almost immediately, and long
 * enough that a burst of probes costs one round trip.
 */
const SNAPSHOT_TTL_MS = 2_000

const globalForProbe = globalThis as typeof globalThis & {
  __saraswatiReadiness?: { at: number; snapshot: ReadinessSnapshot }
}

/**
 * A probe must not out-wait the thing it is probing.
 *
 * The pool already refuses a connection after 5s, but a query that merely
 * *runs* slowly would hold the probe open for the statement timeout. A
 * readiness check that takes 15s to say "not ready" has already failed at its
 * job, so it gives up well before that.
 */
const PROBE_TIMEOUT_MS = 3_000

async function withTimeout<T>(operation: Promise<T>, ms: number): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      operation,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms)
      }),
    ])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function probeDatabase(): Promise<{ state: DependencyState; latencyMs: number | null }> {
  if (!hasDatabase()) return { state: "off", latencyMs: null }
  const started = Date.now()
  // `select 1` and nothing more: this asks whether a connection can be had and
  // a round trip completed, not whether any particular table is in good order.
  const result = await withTimeout(getDb().execute(sql`select 1 as ok`), PROBE_TIMEOUT_MS)
  if (result === null) return { state: "down", latencyMs: null }
  return { state: "ok", latencyMs: Date.now() - started }
}

async function probeCache(): Promise<{ state: DependencyState; latencyMs: number | null }> {
  if (!isRedisConfigured()) return { state: "off", latencyMs: null }
  const started = Date.now()
  const pong = await withTimeout(
    withRedis((redis) => redis.ping()),
    PROBE_TIMEOUT_MS
  )
  if (pong !== "PONG") return { state: "degraded", latencyMs: null }
  return { state: "ok", latencyMs: Date.now() - started }
}

/**
 * The current verdict, re-measured at most every few seconds.
 *
 * `ready` turns on the database alone. Redis being down is reported, and
 * deliberately does not make an instance unready: every path that uses it
 * falls back to PostgreSQL, so the site is slower rather than wrong. Pulling
 * healthy instances out of rotation over a cache would turn a degradation into
 * an outage.
 */
export async function readinessSnapshot(): Promise<ReadinessSnapshot> {
  const cached = globalForProbe.__saraswatiReadiness
  if (cached && Date.now() - cached.at < SNAPSHOT_TTL_MS) return cached.snapshot

  const [database, cache] = await Promise.all([probeDatabase(), probeCache()])

  const snapshot: ReadinessSnapshot = {
    ready: database.state === "ok",
    database: database.state,
    cache: cache.state,
    databaseLatencyMs: database.latencyMs,
    cacheLatencyMs: cache.latencyMs,
    pool: poolStats(),
    checkedAt: new Date(),
  }

  globalForProbe.__saraswatiReadiness = { at: Date.now(), snapshot }
  return snapshot
}
