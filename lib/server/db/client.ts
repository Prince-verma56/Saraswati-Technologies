import "server-only"
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"
import { getEnv } from "../env"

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

// Reuse one pool across hot reloads in development and across invocations of
// a warm serverless instance.
const globalForDb = globalThis as typeof globalThis & { __saraswatiDb?: DbState }

export function getDb(): Database {
  if (globalForDb.__saraswatiDb) return globalForDb.__saraswatiDb.db

  const env = getEnv()
  if (!env.DATABASE_URL) throw new DatabaseNotConfiguredError()

  const pool = new Pool({
    connectionString: env.DATABASE_URL,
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

/** Closes the pool (CLI scripts and tests). */
export async function closeDb(): Promise<void> {
  const state = globalForDb.__saraswatiDb
  if (!state) return
  globalForDb.__saraswatiDb = undefined
  await state.pool.end()
}
