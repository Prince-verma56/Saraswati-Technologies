/**
 * Loaded before every test file (`npm test` → node --test --import ./tests/setup.mts).
 * node:test runs each file in its own process, so each file gets a fresh,
 * fully migrated PostgreSQL database that is dropped afterwards, plus an
 * isolated Redis key prefix and media directory. Development data is never touched.
 */
import { after } from "node:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Client, Pool } from "pg"
import { loadLocalEnv } from "../scripts/lib/load-env"

loadLocalEnv()
Object.assign(process.env, { NODE_ENV: "test" })

const base = process.env.TEST_DATABASE_URL
if (!base) throw new Error("TEST_DATABASE_URL is required to run the test suite (see .env.example).")
const baseUrl = new URL(base)
if (!["127.0.0.1", "localhost"].includes(baseUrl.hostname)) throw new Error("Tests only run against a local database.")

const dbName = `saraswati_t_${process.pid}_${Math.random().toString(36).slice(2, 8)}`
const adminUrl = new URL(base)
adminUrl.pathname = "/postgres"

const admin = new Client({ connectionString: adminUrl.toString() })
await admin.connect()
await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(dbName)}`)
await admin.end()

const testUrl = new URL(base)
testUrl.pathname = `/${dbName}`
const pool = new Pool({ connectionString: testUrl.toString(), max: 1 })
await migrate(drizzle({ client: pool }), { migrationsFolder: path.resolve("drizzle") })
await pool.end()

const mediaDir = mkdtempSync(path.join(tmpdir(), "saraswati-media-"))
process.env.DATABASE_URL = testUrl.toString()
process.env.REDIS_KEY_PREFIX = `st-test:${dbName}:`
process.env.MEDIA_LOCAL_DIR = mediaDir
process.env.MEDIA_STORAGE = "local"
process.env.MAIL_PROVIDER = "none"
process.env.APP_URL = "http://localhost:3999"
process.env.ADMIN_SETUP_TOKEN = "test-setup-token-0123456789abcdefghijklmnop"
process.env.ADMIN_SESSION_SECRET ??= "test-session-secret-0123456789abcdefghijklmnopqrstuvwxyz"

after(async () => {
  const { closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  await closeRedis()
  await closeDb()
  const cleanup = new Client({ connectionString: adminUrl.toString() })
  await cleanup.connect()
  await cleanup.query(`DROP DATABASE IF EXISTS ${cleanup.escapeIdentifier(dbName)} WITH (FORCE)`)
  await cleanup.end()
  rmSync(mediaDir, { recursive: true, force: true })
})
