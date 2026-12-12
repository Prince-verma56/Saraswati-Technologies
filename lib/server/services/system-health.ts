import "server-only"
import { sql } from "drizzle-orm"
import { getDb } from "../db/client"
import { DEPLOYMENT_LABELS, deploymentEnvironment, getEnv, isProduction } from "../env"
import { poolStats } from "../db/client"
import { isMailConfigured } from "../mail"
import { isRedisConfigured, withRedis } from "../redis"
import type { StatusItem } from "./system-status"

/**
 * Observability for the parts of the platform we actually run.
 *
 * Every number here is measured at request time against our own PostgreSQL and
 * Redis. Nothing is read from the legacy cPanel account, and nothing is
 * synthesised: a check that cannot be taken reports `unavailable` rather than a
 * placeholder figure. See brain/07-admin/EXISTING_CPANEL_CAPABILITY_AUDIT.md
 * for why the hosting panel is deliberately not a source here.
 */

export interface Metric {
  label: string
  /** Null when the measurement could not be taken. Never a stand-in value. */
  value: string | null
  hint?: string
}

export interface MigrationRecord {
  name: string
  appliedAt: string
}

export interface DatabaseHealth {
  reachable: boolean
  /** Round-trip of the health query itself, in milliseconds. */
  latencyMs: number | null
  version: string | null
  sizeBytes: number | null
  /** Backends currently connected to this database, including this one. */
  connections: number | null
  maxConnections: number | null
  migrationsApplied: number | null
  recentMigrations: MigrationRecord[]
  largestTables: { name: string; bytes: number }[]
  error: string | null
}

export interface CacheHealth {
  configured: boolean
  reachable: boolean
  latencyMs: number | null
  /** Bytes reported by Redis INFO memory. */
  memoryUsedBytes: number | null
  memoryPeakBytes: number | null
  keyCount: number | null
  /** Our own cache entries, counted by key prefix. */
  cachedEntries: number | null
  uptimeSeconds: number | null
  error: string | null
}

export interface SystemHealth {
  database: DatabaseHealth
  cache: CacheHealth
  services: StatusItem[]
  runtime: Metric[]
  checkedAt: string
}

/** Bytes as a short human string. Returns null for a measurement we do not have. */
export function formatBytes(bytes: number | null): string | null {
  if (bytes === null || !Number.isFinite(bytes)) return null
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds)) return null
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor((seconds % 86_400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

async function readDatabaseHealth(): Promise<DatabaseHealth> {
  const empty: DatabaseHealth = {
    reachable: false,
    latencyMs: null,
    version: null,
    sizeBytes: null,
    connections: null,
    maxConnections: null,
    migrationsApplied: null,
    recentMigrations: [],
    largestTables: [],
    error: null,
  }

  const started = Date.now()
  try {
    const db = getDb()
    const overview = await db.execute<{
      version: string
      size: string
      connections: number
      max_connections: string
    }>(sql`
      SELECT current_setting('server_version') AS version,
             pg_database_size(current_database())::text AS size,
             (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database()) AS connections,
             current_setting('max_connections') AS max_connections
    `)
    const row = overview.rows[0]
    const latencyMs = Date.now() - started

    // The migration ledger and table sizes are useful but not essential: a
    // failure in either must not take the whole panel down.
    let migrationsApplied: number | null = null
    let recentMigrations: MigrationRecord[] = []
    try {
      const migrations = await db.execute<{ hash: string; created_at: string }>(sql`
        SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at DESC LIMIT 5
      `)
      const total = await db.execute<{ count: number }>(sql`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`)
      migrationsApplied = total.rows[0]?.count ?? null
      recentMigrations = migrations.rows.map((entry) => ({
        name: entry.hash.slice(0, 12),
        appliedAt: new Date(Number(entry.created_at)).toISOString(),
      }))
    } catch {
      // Ledger unreadable — reported as unavailable rather than guessed at.
    }

    let largestTables: { name: string; bytes: number }[] = []
    try {
      const tables = await db.execute<{ name: string; bytes: string }>(sql`
        SELECT relname AS name, pg_total_relation_size(c.oid)::text AS bytes
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind = 'r' AND n.nspname = 'public'
        ORDER BY pg_total_relation_size(c.oid) DESC
        LIMIT 5
      `)
      largestTables = tables.rows.map((entry) => ({ name: entry.name, bytes: Number(entry.bytes) }))
    } catch {
      // Size introspection unavailable on this role.
    }

    return {
      reachable: true,
      latencyMs,
      version: row.version,
      sizeBytes: Number(row.size),
      connections: row.connections,
      maxConnections: Number(row.max_connections),
      migrationsApplied,
      recentMigrations,
      largestTables,
      error: null,
    }
  } catch (error) {
    return { ...empty, error: error instanceof Error ? error.message : "Not reachable" }
  }
}

/** Parses the `key:value` block Redis INFO returns. */
function parseRedisInfo(info: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of info.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue
    const separator = line.indexOf(":")
    if (separator > 0) result[line.slice(0, separator)] = line.slice(separator + 1)
  }
  return result
}

async function readCacheHealth(): Promise<CacheHealth> {
  const base: CacheHealth = {
    configured: isRedisConfigured(),
    reachable: false,
    latencyMs: null,
    memoryUsedBytes: null,
    memoryPeakBytes: null,
    keyCount: null,
    cachedEntries: null,
    uptimeSeconds: null,
    error: null,
  }
  if (!base.configured) return base

  const started = Date.now()
  try {
    const measured = await withRedis(async (redis) => {
      const [memory, server, keyspace] = await Promise.all([redis.info("memory"), redis.info("server"), redis.info("keyspace")])
      // Our own entries only, counted by prefix rather than the whole instance.
      const prefix = redis.options.keyPrefix ?? ""
      const scan = await redis.scan(0, "MATCH", `${prefix}cache:*`, "COUNT", 1000)
      return { memory: parseRedisInfo(memory), server: parseRedisInfo(server), keyspace, sampled: scan[1].length }
    })

    if (!measured) return { ...base, error: "Unavailable — reads and rate limits fall back to PostgreSQL" }

    const dbLine = /db\d+:keys=(\d+)/.exec(measured.keyspace)
    return {
      ...base,
      reachable: true,
      latencyMs: Date.now() - started,
      memoryUsedBytes: Number(measured.memory.used_memory) || null,
      memoryPeakBytes: Number(measured.memory.used_memory_peak) || null,
      keyCount: dbLine ? Number(dbLine[1]) : null,
      cachedEntries: measured.sampled,
      uptimeSeconds: Number(measured.server.uptime_in_seconds) || null,
    }
  } catch (error) {
    return { ...base, error: error instanceof Error ? error.message : "Unavailable" }
  }
}

/**
 * This instance's own pool, which is the one that can run out.
 *
 * `pg_stat_activity` counts every backend on the server — other instances,
 * psql sessions, the migration runner — so it cannot say whether *this*
 * process is short of connections. `waiting` is the figure to watch: above
 * zero means requests are queueing for a client rather than doing work.
 */
function poolMetric(): Metric {
  const stats = poolStats()
  if (!stats) {
    return {
      label: "Database pool",
      value: `max ${getEnv().DATABASE_POOL_MAX}`,
      hint: "No connection has been opened by this instance yet",
    }
  }
  return {
    label: "Database pool",
    value: `${stats.total - stats.idle} busy · ${stats.idle} idle · max ${stats.max}`,
    hint:
      stats.waiting > 0
        ? `${stats.waiting} request${stats.waiting === 1 ? "" : "s"} queued for a connection — the pool is undersized for this load`
        : "No requests are waiting for a connection",
  }
}

/** Configuration facts worth seeing next to the live measurements. No secrets. */
function readRuntime(): Metric[] {
  const env = getEnv()
  return [
    {
      label: "Deployment",
      value: DEPLOYMENT_LABELS[deploymentEnvironment()],
      hint: `Build: ${env.NODE_ENV}`,
    },
    { label: "Node", value: process.version },
    {
      label: "Process uptime",
      value: formatDuration(Math.round(process.uptime())),
      hint: "Since this server instance started",
    },
    {
      label: "Media storage",
      value: env.MEDIA_STORAGE === "s3" ? "S3-compatible" : "Local disk",
      hint: env.MEDIA_STORAGE === "local" && isProduction() ? "Needs a persistent volume in production" : undefined,
    },
    {
      label: "Transactional e-mail",
      value: isMailConfigured() ? "Configured" : "Not configured",
      hint: isMailConfigured() ? undefined : "Invitation and reset links are shared manually",
    },
    poolMetric(),
  ]
}

export async function getSystemHealth(services: StatusItem[]): Promise<SystemHealth> {
  const [database, cache] = await Promise.all([readDatabaseHealth(), readCacheHealth()])
  return { database, cache, services, runtime: readRuntime(), checkedAt: new Date().toISOString() }
}
