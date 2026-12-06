import "server-only"
import Redis from "ioredis"
import { getEnv, getRedisTimings } from "./env"

/**
 * Single shared Redis connection per server process. Redis is an accelerator,
 * never a source of truth: callers use `withRedis`, which returns `null` when
 * Redis is not configured, not yet connected, or failing, so they can fall back
 * to PostgreSQL. Commands never queue while disconnected (fail fast), and after
 * a failure a short circuit breaker stops every request from waiting on it.
 */
interface RedisState {
  client: Redis
  downUntil: number
  lastErrorLog: number
  readyWaitMs: number
}

const globalForRedis = globalThis as typeof globalThis & { __saraswatiRedis?: RedisState }

const CIRCUIT_OPEN_MS = 5_000

function getState(): RedisState | null {
  const env = getEnv()
  if (!env.REDIS_URL) return null
  if (globalForRedis.__saraswatiRedis) return globalForRedis.__saraswatiRedis

  const timings = getRedisTimings()
  const client = new Redis(env.REDIS_URL, {
    keyPrefix: env.REDIS_KEY_PREFIX,
    connectTimeout: timings.connectTimeoutMs,
    commandTimeout: timings.commandTimeoutMs,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    // Keep reconnecting in the background with a capped back-off.
    retryStrategy: (attempt) => Math.min(attempt * 500, 10_000),
  })
  const state: RedisState = { client, downUntil: 0, lastErrorLog: 0, readyWaitMs: timings.readyWaitMs }
  client.on("error", (error) => {
    const now = Date.now()
    if (now - state.lastErrorLog > 60_000) {
      state.lastErrorLog = now
      console.warn("[redis] unavailable, falling back to PostgreSQL:", error.message)
    }
  })
  globalForRedis.__saraswatiRedis = state
  return state
}

async function waitUntilReady(state: RedisState): Promise<boolean> {
  const { client } = state
  if (client.status === "ready") return true
  if (Date.now() < state.downUntil || client.status === "end") return false
  const ready = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      client.off("ready", onReady)
      resolve(false)
    }, state.readyWaitMs)
    const onReady = () => {
      clearTimeout(timer)
      resolve(true)
    }
    client.once("ready", onReady)
  })
  if (!ready) state.downUntil = Date.now() + CIRCUIT_OPEN_MS
  return ready
}

/**
 * Runs `operation` against Redis. Resolves to `null` (never throws) when Redis
 * is unavailable, so the caller can use its PostgreSQL path instead.
 */
export async function withRedis<T>(operation: (client: Redis) => Promise<T>): Promise<T | null> {
  const state = getState()
  if (!state || !(await waitUntilReady(state))) return null
  try {
    return await operation(state.client)
  } catch (error) {
    state.downUntil = Date.now() + CIRCUIT_OPEN_MS
    const now = Date.now()
    if (now - state.lastErrorLog > 60_000) {
      state.lastErrorLog = now
      console.warn("[redis] command failed, falling back:", error instanceof Error ? error.message : error)
    }
    return null
  }
}

export function isRedisConfigured(): boolean {
  return Boolean(getEnv().REDIS_URL)
}

/** Closes the shared connection (CLI scripts and tests). */
export async function closeRedis(): Promise<void> {
  const state = globalForRedis.__saraswatiRedis
  if (!state) return
  globalForRedis.__saraswatiRedis = undefined
  try {
    await state.client.quit()
  } catch {
    state.client.disconnect()
  }
}
