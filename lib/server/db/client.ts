import "server-only"
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"
import { getEnv, isLocalHost } from "../env"

export type Database = NodePgDatabase<typeof schema>
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]
/** Accepts either the root database or an open transaction. */
export type Executor = Database | Transaction

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not configured. Set it in .env.local (see .env.example).")
    this.name = "DatabaseNotConfiguredError"
  }
}

interface DbState {
  pool: Pool
  db: Database
}

/**
 * node-postgres sends credentials and rows in the clear unless TLS is asked
 * for, so a managed database reached over the public internet must never be
 * used without it. Railway's Postgres presents a self-signed certificate, so
 * the chain cannot be verified against a public CA: `sslmode=no-verify`
 * encrypts the connection without demanding a verifiable chain. Anything that
 * is not a local container therefore gets TLS, whether or not the URL says so.
 */
function sslFor(connectionString: string): { rejectUnauthorized: boolean } | undefined {
  if (isLocalHost(connectionString)) return undefined
  try {
    const mode = new URL(connectionString).searchParams.get("sslmode")
    // An explicit verifying mode is honoured; pg applies it from the URL itself.
    if (mode === "verify-full" || mode === "verify-ca") return undefined
    if (mode === "disable") {
      throw new Error(
        "DATABASE_URL points at a remote host with sslmode=disable. Production traffic must be encrypted; use sslmode=no-verify (Railway) or verify-full."
      )
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("DATABASE_URL points")) throw error
  }
  return { rejectUnauthorized: false }
}

// Reuse one pool across hot reloads in development and across invocations of
// a warm serverless instance.
const globalForDb = globalThis as typeof globalThis & { __saraswatiDb?: DbState }

export function getDb(): Database {
  if (globalForDb.__saraswatiDb) return globalForDb.__saraswatiDb.db

  const env = getEnv()
  if (!env.DATABASE_URL) throw new DatabaseNotConfiguredError()

  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    ssl: sslFor(env.DATABASE_URL),
    max: env.DATABASE_POOL_MAX,
    // Fail fast so a missing database never stalls a render or a build.
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    statement_timeout: 15_000,
  })
  pool.on("error", (error) => {
    console.error("[db] idle client error", error.message)
  })

  const db = drizzle({ client: pool, schema })
  globalForDb.__saraswatiDb = { pool, db }
  return db
}

export interface PoolStats {
  /** Clients the pool currently holds, idle and busy together. */
  total: number
  /** Clients sitting unused, ready to serve immediately. */
  idle: number
  /** Callers queued because every client is busy. Sustained > 0 means the pool is too small. */
  waiting: number
  /** The ceiling from DATABASE_POOL_MAX. */
  max: number
}

/**
 * How hard this process is leaning on its pool.
 *
 * Read from the pool itself, not from `pg_stat_activity`: that counts every
 * backend on the server, including other instances, psql sessions and the
 * migration runner, so it cannot answer "is *this* instance running out of
 * connections?". `waiting` above zero for any length of time is the signal
 * that matters — requests are queueing for a client, and latency is being
 * spent waiting rather than working.
 *
 * Returns null before anything has opened the pool, which is honest: a pool
 * that does not exist has no utilisation.
 */
export function poolStats(): PoolStats | null {
  const state = globalForDb.__saraswatiDb
  if (!state) return null
  return {
    total: state.pool.totalCount,
    idle: state.pool.idleCount,
    waiting: state.pool.waitingCount,
    max: getEnv().DATABASE_POOL_MAX,
  }
}

/** Closes the pool (CLI scripts and tests). */
export async function closeDb(): Promise<void> {
  const state = globalForDb.__saraswatiDb
  if (!state) return
  globalForDb.__saraswatiDb = undefined
  await state.pool.end()
}
