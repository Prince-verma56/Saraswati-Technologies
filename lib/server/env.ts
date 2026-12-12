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
   * "smtp" sends through Nodemailer — Gmail SMTP on the business mailbox,
   * support@saraswatitechnologies.in. "resend" is the original HTTP provider.
   * "none" disables delivery without breaking anything: callers fall back to
   * administrator-assisted delivery.
   */
  MAIL_PROVIDER: z.enum(["none", "resend", "smtp"]).default("none"),
  RESEND_API_KEY: optionalString,
  MAIL_FROM: optionalString,

  // SMTP. The password is a Google App Password for the business mailbox: it
  // grants access to that account, so it is server-only and never logged.
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(465),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((value) => value !== "false")
    .pipe(z.boolean()),
  SMTP_USER: optionalString,
  /**
   * Google shows an App Password as four groups of four ("abcd efgh ijkl
   * mnop"); the spaces are presentation, not part of the secret. Stripping
   * them here means a value pasted straight off that screen authenticates
   * instead of failing with an opaque "Username and Password not accepted".
   */
  SMTP_PASSWORD: z
    .string()
    .trim()
    .transform((value) => value.replace(/\s+/g, ""))
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  EMAIL_FROM_NAME: z.string().default("Saraswati Technologies"),
  EMAIL_FROM_ADDRESS: optionalString,
  /**
   * Where internal notifications go. Falls back to the sender address, but is
   * a separate variable on purpose: the mailbox that *sends* and the mailbox
   * that is *notified* can be changed independently later.
   */
  ADMIN_NOTIFICATION_EMAIL: optionalString,

  /**
   * Demo delivery. With this on, every outgoing message — whatever addressed
   * it, templated or not — is redirected to EMAIL_DEMO_RECIPIENT, prefixed
   * "[DEMO]" and labelled a simulation. No real customer can be contacted.
   * Enforced in `lib/server/mail.ts`, the single exit from the application, so
   * no pathway can opt out of it.
   */
  EMAIL_DEMO_MODE: z
    .string()
    .optional()
    .transform((value) => value === "true")
    .pipe(z.boolean()),
  /** The inbox demo mode delivers to. Falls back to ADMIN_NOTIFICATION_EMAIL. */
  EMAIL_DEMO_RECIPIENT: optionalString,

  /**
   * Which payment path a request takes. Server-only: nothing a browser sends
   * can change it.
   *
   *   demo — nothing leaves the process. The simulated provider answers, so
   *          the whole journey can be exercised with no credential at all.
   *   test — the real Razorpay and PayPal code, against their **test and
   *          sandbox** credentials. Real SDKs, real checkout windows, real
   *          webhooks, and no real money. This is the mode for seeing the
   *          actual provider interfaces.
   *   live — the real code against **live** credentials. Needs
   *          ENABLE_LIVE_PAYMENTS as well; see below.
   */
  PAYMENT_MODE: z.enum(["demo", "test", "live"]).default("demo"),
  /**
   * The second lock on real money.
   *
   * Two independent switches, both of which must be thrown, because a single
   * flag is one careless copy of an environment file away from charging
   * somebody. `PAYMENT_MODE=live` says which code path; this says that live
   * charging has actually been authorised. Either one left alone keeps every
   * transaction simulated.
   */
  ENABLE_LIVE_PAYMENTS: z
    .string()
    .optional()
    .transform((value) => value === "true")
    .pipe(z.boolean()),

  // ── Razorpay. Server-only: none of these may ever be NEXT_PUBLIC_. The
  // browser receives the key id from the server at checkout time; the secret
  // never leaves this process.
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  /** Verified against the RAW webhook body, so it must match byte for byte. */
  RAZORPAY_WEBHOOK_SECRET: optionalString,

  // ── PayPal. Sandbox and live credentials are separate variables rather than
  // one pair switched by mode: a live secret must never be reachable from a
  // simulated run, and keeping both lets sandbox testing continue after live
  // is enabled.
  PAYPAL_SANDBOX_CLIENT_ID: optionalString,
  PAYPAL_SANDBOX_CLIENT_SECRET: optionalString,
  PAYPAL_SANDBOX_WEBHOOK_ID: optionalString,
  PAYPAL_LIVE_CLIENT_ID: optionalString,
  PAYPAL_LIVE_CLIENT_SECRET: optionalString,
  PAYPAL_LIVE_WEBHOOK_ID: optionalString,
  /**
   * The currency PayPal is charged in. PayPal cannot settle INR for an
   * India-based merchant, so an international order is converted to this
   * currency at the published rate. Must be a currency the merchant account
   * actually holds — verify in the PayPal dashboard before enabling live.
   */
  PAYPAL_CURRENCY: z.string().trim().length(3).toUpperCase().default("USD"),

  /**
   * Comma-separated addresses allowed to order a product marked as a demo
   * article. Empty refuses everybody, which is the safe default: the failure
   * mode of the opposite is a test product on sale to the public.
   */
  DEMO_PRODUCT_ALLOWLIST: optionalString,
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

/**
 * Drops the cached snapshot so a test can re-read `process.env`.
 *
 * Payment behaviour turns on configuration, so the configuration itself has to
 * be testable. It refuses to run outside the test environment: clearing this
 * cache in a live process would let a mid-flight change of PAYMENT_MODE take
 * effect, which is exactly the surprise the cache exists to prevent.
 */
export function resetEnvForTests(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("resetEnvForTests is available in the test environment only.")
  }
  cached = null
}

export type DeploymentEnvironment = "local" | "preview" | "production"

export const DEPLOYMENT_LABELS: Record<DeploymentEnvironment, string> = {
  local: "Local development",
  preview: "Preview",
  production: "Production",
}

/**
 * Which deployment this process is, as distinct from how it was built.
 *
 * `NODE_ENV` cannot answer this. Vercel builds previews and production
 * identically, so both report `production`, and an operator reading that on a
 * status screen cannot tell whether the figures in front of them describe
 * real customer traffic or a branch nobody has visited. `VERCEL_ENV` is the
 * value that distinguishes them, and it is set by the platform at runtime
 * rather than configured, so it cannot drift out of step with reality.
 *
 * Read from `process.env` directly: it is absent locally, which is itself the
 * answer, and a cached snapshot would be no better.
 */
export function deploymentEnvironment(): DeploymentEnvironment {
  const vercel = process.env.VERCEL_ENV
  if (vercel === "production") return "production"
  if (vercel === "preview") return "preview"
  return "local"
}

export const isProduction = () => getEnv().NODE_ENV === "production"

/**
 * True only when real money may move.
 *
 * Both switches, every time. `test` can never satisfy this, however it is
 * configured, so exercising the real gateways against sandbox credentials
 * cannot drift into charging somebody.
 */
export function livePaymentsEnabled(): boolean {
  const env = getEnv()
  return env.PAYMENT_MODE === "live" && env.ENABLE_LIVE_PAYMENTS
}

/**
 * True when a real provider is contacted — in `test` against sandbox and test
 * credentials, in `live` against the real ones.
 *
 * This is the question the provider registry asks. "Is a gateway involved?"
 * and "can money move?" are genuinely different questions, and conflating
 * them was the reason there was no way to see the real Razorpay and PayPal
 * interfaces without turning on live payments.
 */
export function usesRealGateway(): boolean {
  return getEnv().PAYMENT_MODE === "test" || livePaymentsEnabled()
}

/** The configured path: "demo" | "test" | "live". */
export function paymentMode(): "demo" | "test" | "live" {
  const env = getEnv()
  if (env.PAYMENT_MODE === "live") return livePaymentsEnabled() ? "live" : "demo"
  return env.PAYMENT_MODE
}

/**
 * What an order, payment and invoice are stamped with.
 *
 * Only `live` produces a real record. A `test`-mode order went through a real
 * gateway but took no money, so it is recorded as a rehearsal and gets a
 * watermarked demo document — anything else would put a sandbox transaction
 * into the statutory invoice series.
 */
export function orderRecordMode(): "demo" | "live" {
  return livePaymentsEnabled() ? "live" : "demo"
}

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
