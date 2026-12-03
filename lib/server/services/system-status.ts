import "server-only"
import { sql } from "drizzle-orm"
import { getDb } from "../db/client"
import { getEnv, isProduction } from "../env"
import { isMailConfigured } from "../mail"
import { isRedisConfigured, withRedis } from "../redis"

export interface StatusItem {
  label: string
  state: "ok" | "warning" | "error" | "off"
  detail: string
}

/** Live infrastructure checks for System Settings. No secrets are returned. */
export async function getSystemStatus(): Promise<StatusItem[]> {
  const env = getEnv()
  const items: StatusItem[] = []

  const dbStart = Date.now()
  try {
    const result = await getDb().execute<{ migrations: number; version: string }>(sql`
      SELECT (SELECT count(*)::int FROM drizzle.__drizzle_migrations) AS migrations, current_setting('server_version') AS version
    `)
    const row = result.rows[0]
    items.push({ label: "PostgreSQL", state: "ok", detail: `Connected · v${row.version} · ${row.migrations} migrations applied · ${Date.now() - dbStart} ms` })
  } catch {
    items.push({ label: "PostgreSQL", state: "error", detail: "Not reachable" })
  }

  if (!isRedisConfigured()) {
    items.push({ label: "Redis cache", state: "off", detail: "Not configured — reads and rate limits use PostgreSQL" })
  } else {
    const redisStart = Date.now()
    const pong = await withRedis((redis) => redis.ping())
    items.push(
      pong === "PONG"
        ? { label: "Redis cache", state: "ok", detail: `Connected · ${Date.now() - redisStart} ms` }
        : { label: "Redis cache", state: "warning", detail: "Unavailable — falling back to PostgreSQL" }
    )
  }

  items.push({
    label: "Media storage",
    state: "ok",
    detail: env.MEDIA_STORAGE === "s3" ? "S3-compatible object storage" : isProduction() ? "Local disk — requires a persistent volume in production" : "Local disk (development)",
  })
  if (env.MEDIA_STORAGE === "local" && isProduction()) items[items.length - 1].state = "warning"

  items.push(
    isMailConfigured()
      ? { label: "E-mail delivery", state: "ok", detail: "Invitations and reset links are e-mailed" }
      : { label: "E-mail delivery", state: "off", detail: "Not configured — Super Admins share invitation and reset links manually" }
  )

  if (env.ADMIN_SETUP_TOKEN) {
    items.push({ label: "Setup token", state: "warning", detail: "ADMIN_SETUP_TOKEN is still set. Remove it now that setup is complete." })
  }
  return items
}
