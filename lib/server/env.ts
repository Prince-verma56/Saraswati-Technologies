import "server-only"
import { z } from "zod"

/**
 * Typed, lazily validated server configuration. Only this module reads
 * `process.env` for backend settings, so secrets stay inside the server layer.
 * Parsing is deferred to first use: a build or a public page can run without a
 * database configured and falls back to the verified static content.
 */
const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional()

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: optionalString,
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  /** Cache and rate-limit store. Optional: every Redis use falls back to PostgreSQL. */
  REDIS_URL: optionalString,
  REDIS_KEY_PREFIX: z.string().default("st:"),
  /**
   * How long a caller waits for the shared Redis connection to become ready
   * before falling back to PostgreSQL. A local Docker Redis is ready in
   * single-digit milliseconds, but a managed Redis reached over a TCP proxy in
   * another region needs well over a second for TCP + AUTH on a cold start, so
   * production defaults are far more generous than development ones.
   */
  REDIS_READY_TIMEOUT_MS: z.coerce.number().int().min(100).max(30_000).optional(),
  REDIS_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(500).max(30_000).optional(),
  REDIS_COMMAND_TIMEOUT_MS: z.coerce.number().int().min(250).max(30_000).optional(),
  /** Keys the HMAC that turns session/invite tokens into stored digests. ≥ 32 chars. */
  ADMIN_SESSION_SECRET: optionalString,
  APP_URL: optionalString,
  ADMIN_SETUP_TOKEN: optionalString,
  MEDIA_STORAGE: z.enum(["local", "s3"]).default("local"),
  MEDIA_LOCAL_DIR: z.string().default("storage/media"),
  MEDIA_MAX_UPLOAD_MB: z.coerce.number().min(1).max(50).default(8),
  S3_ENDPOINT: optionalString,
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: optionalString,
  S3_ACCESS_KEY_ID: optionalString,
  S3_SECRET_ACCESS_KEY: optionalString,
  /**
   * "smtp" sends through Nodemailer (Gmail in development, the client's own
   * mailbox later — only the variables change). "resend" is the original HTTP
   * provider. "none" disables delivery without breaking anything: callers fall
   * back to administrator-assisted delivery.
   */
  MAIL_PROVIDER: z.enum(["none", "resend", "smtp"]).default("none"),
  RESEND_API_KEY: optionalString,
  MAIL_FROM: optionalString,

  // SMTP. The password is a Google App Password in development: it grants
  // account access, so it is server-only and never logged.
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(465),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => value !== "false")
    .pipe(z.boolean()),
  SMTP_USER: optionalString,
  SMTP_PASSWORD: optionalString,
  EMAIL_FROM_NAME: z.string().default("Saraswati Technologies"),
  EMAIL_FROM_ADDRESS: optionalString,
  /** Where internal notifications go. Falls back to the sender address. */
  ADMIN_NOTIFICATION_EMAIL: optionalString,

  /**
   * Payments are simulated unless this is deliberately set to "live".
   * Server-only: a request can never switch modes, and demo mode never
   * contacts the payment provider nor moves money.
   */
  PAYMENT_MODE: z.enum(["demo", "live"]).default("demo"),
})

export type ServerEnv = z.infer<typeof envSchema>

let cached: ServerEnv | null = null

export function getEnv(): ServerEnv {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")
      throw new Error(`Invalid server configuration: ${fields}`)
    }
    cached = parsed.data
  }
  return cached
}

export const isProduction = () => getEnv().NODE_ENV === "production"

/** True when a database is configured; public reads use static defaults otherwise. */
export const hasDatabase = () => Boolean(getEnv().DATABASE_URL)

/** Hosts that never leave the machine, so an unencrypted connection is fine. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "postgres", "redis"])

export function isLocalHost(rawUrl: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(rawUrl).hostname)
  } catch {
    return false
  }
}

export interface RedisTimings {
  readyWaitMs: number
  connectTimeoutMs: number
  commandTimeoutMs: number
}

/**
 * Redis timings. Remote Redis (anything that is not a local container) needs a
 * much larger readiness budget than Docker on loopback, or every cold start
 * silently degrades to the PostgreSQL fallback and trips the circuit breaker.
 */
export function redisTimingsFor(
  redisUrl: string | undefined,
  overrides: Partial<Record<"ready" | "connect" | "command", number | undefined>> = {}
): RedisTimings {
  const remote = Boolean(redisUrl) && !isLocalHost(redisUrl!)
  return {
    readyWaitMs: overrides.ready ?? (remote ? 5_000 : 400),
    connectTimeoutMs: overrides.connect ?? (remote ? 10_000 : 2_000),
    commandTimeoutMs: overrides.command ?? (remote ? 5_000 : 1_000),
  }
}

export function getRedisTimings(): RedisTimings {
  const env = getEnv()
  return redisTimingsFor(env.REDIS_URL, {
    ready: env.REDIS_READY_TIMEOUT_MS,
    connect: env.REDIS_CONNECT_TIMEOUT_MS,
    command: env.REDIS_COMMAND_TIMEOUT_MS,
  })
}

/**
 * Secret for token digests. Required wherever sessions are created or read;
 * never falls back to a built-in value.
 */
export function getSessionSecret(): string {
  const secret = getEnv().ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must be set to at least 32 random characters (see .env.example).")
  }
  return secret
}

/** Canonical origin without trailing slash, used for links sent outside the app. */
export function getAppUrl(): string {
  const configured = getEnv().APP_URL
  if (configured) return configured.replace(/\/+$/, "")
  return "http://localhost:3000"
}
