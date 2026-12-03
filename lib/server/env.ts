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
  MAIL_PROVIDER: z.enum(["none", "resend"]).default("none"),
  RESEND_API_KEY: optionalString,
  MAIL_FROM: optionalString,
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
