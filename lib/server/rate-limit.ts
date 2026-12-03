import "server-only"
import { eq, sql } from "drizzle-orm"
import { getDb } from "./db/client"
import { rateLimits } from "./db/schema"
import { withRedis } from "./redis"

export interface RateLimitRule {
  limit: number
  windowSeconds: number
  blockSeconds: number
}

export interface RateLimitState {
  allowed: boolean
  retryAfterSeconds: number
}

/**
 * Fixed-window limiter. Redis is the primary store (one atomic script per hit);
 * when Redis is unavailable the same rule is enforced in PostgreSQL, so limits
 * never fail open. Once the count exceeds the limit the key is blocked for
 * `blockSeconds`; the hit that triggers the block reports exactly that value,
 * which callers use to audit the transition once.
 */
const HIT_SCRIPT = `
local blocked = redis.call('PTTL', KEYS[2])
if blocked > 0 then return {0, blocked} end
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
if count > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3])
  return {0, tonumber(ARGV[3])}
end
return {1, 0}
`

const countKey = (key: string) => `rl:${key}:count`
const blockKey = (key: string) => `rl:${key}:block`

export async function hitRateLimit(key: string, rule: RateLimitRule): Promise<RateLimitState> {
  const viaRedis = await withRedis(async (redis) => {
    const [allowed, retryMs] = (await redis.eval(
      HIT_SCRIPT,
      2,
      countKey(key),
      blockKey(key),
      String(rule.windowSeconds * 1000),
      String(rule.limit),
      String(rule.blockSeconds * 1000)
    )) as [number, number]
    return { allowed: allowed === 1, retryAfterSeconds: Math.ceil(retryMs / 1000) }
  })
  return viaRedis ?? hitRateLimitPostgres(key, rule)
}

export async function peekRateLimit(key: string): Promise<RateLimitState> {
  const viaRedis = await withRedis(async (redis) => {
    const ttl = await redis.pttl(blockKey(key))
    return ttl > 0 ? { allowed: false, retryAfterSeconds: Math.ceil(ttl / 1000) } : { allowed: true, retryAfterSeconds: 0 }
  })
  if (viaRedis && !viaRedis.allowed) return viaRedis
  // A block recorded during a Redis outage lives in PostgreSQL; honour it too.
  return peekRateLimitPostgres(key)
}

export async function clearRateLimit(key: string): Promise<void> {
  await withRedis((redis) => redis.del(countKey(key), blockKey(key)))
  await getDb().delete(rateLimits).where(eq(rateLimits.key, key))
}

// ── PostgreSQL fallback ──────────────────────────────────────────────────────

async function hitRateLimitPostgres(key: string, rule: RateLimitRule): Promise<RateLimitState> {
  const db = getDb()
  const window = `${rule.windowSeconds} seconds`
  const result = await db.execute<{ count: number; blocked_until: Date | null }>(sql`
    INSERT INTO rate_limits (key, count, window_started_at)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_started_at < now() - ${window}::interval THEN 1 ELSE rate_limits.count + 1 END,
      window_started_at = CASE WHEN rate_limits.window_started_at < now() - ${window}::interval THEN now() ELSE rate_limits.window_started_at END
    RETURNING count, blocked_until
  `)
  const row = result.rows[0]
  const now = Date.now()
  if (row.blocked_until && new Date(row.blocked_until).getTime() > now) {
    return { allowed: false, retryAfterSeconds: Math.ceil((new Date(row.blocked_until).getTime() - now) / 1000) }
  }
  if (row.count > rule.limit) {
    await db
      .update(rateLimits)
      .set({ blockedUntil: sql`now() + ${`${rule.blockSeconds} seconds`}::interval` })
      .where(eq(rateLimits.key, key))
    return { allowed: false, retryAfterSeconds: rule.blockSeconds }
  }
  return { allowed: true, retryAfterSeconds: 0 }
}

async function peekRateLimitPostgres(key: string): Promise<RateLimitState> {
  const [row] = await getDb().select({ blockedUntil: rateLimits.blockedUntil }).from(rateLimits).where(eq(rateLimits.key, key))
  const until = row?.blockedUntil?.getTime() ?? 0
  const now = Date.now()
  return until > now ? { allowed: false, retryAfterSeconds: Math.ceil((until - now) / 1000) } : { allowed: true, retryAfterSeconds: 0 }
}

/** Opportunistic cleanup of expired PostgreSQL fallback windows. */
export async function pruneRateLimits(): Promise<void> {
  await getDb().execute(sql`
    DELETE FROM rate_limits
    WHERE window_started_at < now() - interval '1 day'
      AND (blocked_until IS NULL OR blocked_until < now())
  `)
}
