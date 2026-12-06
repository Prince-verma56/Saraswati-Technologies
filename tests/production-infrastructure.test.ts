import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * Behaviour the Railway + Vercel deployment depends on. These are the rules
 * that silently stop holding when the database and cache move off localhost:
 * transport encryption, the readiness budget for a remote Redis, which header
 * a client address may come from, and that every rate limit has one home.
 */

describe("remote PostgreSQL transport", () => {
  it("treats a local database as plaintext-safe and a remote one as needing TLS", async () => {
    const { isLocalHost } = await import("@/lib/server/env")
    assert.equal(isLocalHost("postgres://u:p@127.0.0.1:5440/saraswati"), true)
    assert.equal(isLocalHost("postgres://u:p@localhost:5440/saraswati"), true)
    assert.equal(isLocalHost("postgres://u:p@thomas.proxy.rlwy.net:57717/railway"), false)
  })

  it("never reports a managed host as local, even on an odd port", async () => {
    const { isLocalHost } = await import("@/lib/server/env")
    assert.equal(isLocalHost("postgres://u:p@db.example.com:5432/app"), false)
    assert.equal(isLocalHost("not a url"), false, "an unparseable URL is not assumed to be local")
  })
})

describe("Redis readiness budget", () => {
  it("allows a remote Redis far longer to connect than a local container", async () => {
    // A Railway Redis over a TCP proxy needs well over a second for the first
    // connection; the local-Docker budget would give up and fall back.
    const { redisTimingsFor } = await import("@/lib/server/env")
    const local = redisTimingsFor("redis://:pw@127.0.0.1:6390/0")
    const remote = redisTimingsFor("redis://default:pw@altaria.proxy.rlwy.net:18823")
    assert.equal(local.readyWaitMs, 400)
    assert.ok(remote.readyWaitMs >= 5_000, `remote budget was ${remote.readyWaitMs}ms`)
    assert.ok(remote.connectTimeoutMs > local.connectTimeoutMs)
    assert.ok(remote.commandTimeoutMs > local.commandTimeoutMs)
  })

  it("lets an explicit override win over both defaults", async () => {
    const { redisTimingsFor } = await import("@/lib/server/env")
    const overridden = redisTimingsFor("redis://default:pw@altaria.proxy.rlwy.net:18823", { ready: 1234 })
    assert.equal(overridden.readyWaitMs, 1234)
    assert.equal(overridden.connectTimeoutMs, 10_000, "an unset override keeps the remote default")
  })

  it("treats an unconfigured Redis as local so nothing waits needlessly", async () => {
    const { redisTimingsFor } = await import("@/lib/server/env")
    assert.equal(redisTimingsFor(undefined).readyWaitMs, 400)
  })
})

describe("client address trust", () => {
  it("prefers the platform header a client cannot set", async () => {
    const { requestMetaFromHeaders } = await import("@/lib/server/request-context")
    const headers = new Headers({
      "x-vercel-forwarded-for": "203.0.113.10",
      // What an attacker would send to dodge a per-IP limit.
      "x-forwarded-for": "198.51.100.99",
    })
    assert.equal(requestMetaFromHeaders(headers).ip, "203.0.113.10")
  })

  it("falls back to x-forwarded-for only when no platform header is present", async () => {
    const { requestMetaFromHeaders } = await import("@/lib/server/request-context")
    assert.equal(requestMetaFromHeaders(new Headers({ "x-forwarded-for": "198.51.100.99" })).ip, "198.51.100.99")
    assert.equal(requestMetaFromHeaders(new Headers({ "x-real-ip": "203.0.113.7" })).ip, "203.0.113.7")
    assert.equal(requestMetaFromHeaders(new Headers()).ip, null)
  })

  it("keeps the first hop of a proxy chain and bounds the stored length", async () => {
    const { requestMetaFromHeaders } = await import("@/lib/server/request-context")
    const headers = new Headers({ "x-vercel-forwarded-for": "203.0.113.10, 70.41.3.18, 150.172.238.178" })
    assert.equal(requestMetaFromHeaders(headers).ip, "203.0.113.10")
    const long = new Headers({ "x-real-ip": "9".repeat(200) })
    assert.ok((requestMetaFromHeaders(long).ip ?? "").length <= 64)
  })
})

describe("rate-limit policies", () => {
  it("keeps every policy in one table rather than at the call sites", async () => {
    const { RATE_LIMIT_POLICIES } = await import("@/lib/server/rate-limit-policies")
    for (const [name, rule] of Object.entries(RATE_LIMIT_POLICIES)) {
      assert.ok(rule.limit > 0, `${name} must allow at least one attempt`)
      assert.ok(rule.windowSeconds > 0, `${name} needs a window`)
      assert.ok(rule.blockSeconds > 0, `${name} needs a block period`)
    }
  })

  it("protects a single account more tightly than a whole address", async () => {
    const { RATE_LIMIT_POLICIES: p } = await import("@/lib/server/rate-limit-policies")
    assert.ok(
      p.adminLoginAccountFromIp.limit < p.adminLoginIp.limit,
      "guessing one account must be stopped sooner than ordinary traffic from an address"
    )
    assert.ok(p.recoveryAccount.limit < p.recoveryIp.limit)
  })

  it("is what the login path actually enforces", async () => {
    const { LOGIN_RULES } = await import("@/lib/server/services/auth-service")
    const { RATE_LIMIT_POLICIES } = await import("@/lib/server/rate-limit-policies")
    assert.deepEqual(LOGIN_RULES.ip, RATE_LIMIT_POLICIES.adminLoginIp)
    assert.deepEqual(LOGIN_RULES.accountFromIp, RATE_LIMIT_POLICIES.adminLoginAccountFromIp)
    assert.deepEqual(LOGIN_RULES.account, RATE_LIMIT_POLICIES.adminLoginAccount)
  })

  it("never advertises an immediate retry", async () => {
    const { retryAfterHeader } = await import("@/lib/server/rate-limit-policies")
    assert.equal(retryAfterHeader(0), "1")
    assert.equal(retryAfterHeader(0.2), "1")
    assert.equal(retryAfterHeader(90), "90")
    assert.equal(retryAfterHeader(90.4), "91")
  })
})

describe("rate limiting under concurrency", () => {
  it("admits exactly the configured number of concurrent attempts", async () => {
    const { hitRateLimit, clearRateLimit } = await import("@/lib/server/rate-limit")
    const key = `concurrency:${process.pid}:${Date.now()}`
    const rule = { limit: 5, windowSeconds: 60, blockSeconds: 60 }
    try {
      const results = await Promise.all(Array.from({ length: 25 }, () => hitRateLimit(key, rule)))
      const allowed = results.filter((state) => state.allowed).length
      assert.equal(allowed, 5, `25 simultaneous hits let ${allowed} through, expected 5`)
      const blocked = results.filter((state) => !state.allowed)
      assert.ok(blocked.every((state) => state.retryAfterSeconds > 0), "a blocked caller is always told when to retry")
    } finally {
      await clearRateLimit(key)
    }
  })

  it("lets the caller through again once the window has passed", async () => {
    const { hitRateLimit, clearRateLimit } = await import("@/lib/server/rate-limit")
    const key = `window-reset:${process.pid}:${Date.now()}`
    const rule = { limit: 1, windowSeconds: 1, blockSeconds: 1 }
    try {
      assert.equal((await hitRateLimit(key, rule)).allowed, true)
      assert.equal((await hitRateLimit(key, rule)).allowed, false, "the second hit inside the window is refused")
      await new Promise((resolve) => setTimeout(resolve, 1_300))
      assert.equal((await hitRateLimit(key, rule)).allowed, true, "the limit lifts once the block expires")
    } finally {
      await clearRateLimit(key)
    }
  })
})
