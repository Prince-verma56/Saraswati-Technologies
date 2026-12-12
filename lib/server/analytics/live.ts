import "server-only"
import { withRedis } from "../redis"

/**
 * Who is on the site right now, approximately.
 *
 * ## Why Redis, and why a TTL rather than a sign-out
 *
 * A visitor never tells you they have left. They close the laptop, lose
 * signal, or the tab crashes — and any design that waits for a goodbye
 * eventually shows a hundred people on an empty site.
 *
 * So presence is a key that expires. A page that is open and visible renews
 * it every 20 seconds; one that stops renewing disappears 90 seconds later,
 * whatever happened to it. Redis does the forgetting, which is the one thing
 * it is better at than PostgreSQL.
 *
 * Nothing here is durable, and nothing here matters if it is lost. A Redis
 * outage makes the live count read zero, which is wrong but harmless, and
 * every permanent record is untouched in PostgreSQL.
 */

/** How long a heartbeat keeps a session visible. */
const PRESENCE_TTL_SECONDS = 90

const presenceKey = (sessionId: string) => `analytics:live:${sessionId}`
const PRESENCE_SCAN = "analytics:live:*"

export interface LivePresence {
  path: string
  device: string
}

/**
 * Records that a session is still here.
 *
 * Called only by a visible page: a hidden tab is not a person looking at the
 * site, and counting it is the difference between "active visitors" and
 * "tabs somebody forgot about".
 */
export async function recordHeartbeat(sessionId: string, presence: LivePresence): Promise<void> {
  await withRedis((redis) =>
    redis.set(presenceKey(sessionId), JSON.stringify(presence), "EX", PRESENCE_TTL_SECONDS)
  )
}

export async function clearPresence(sessionId: string): Promise<void> {
  await withRedis((redis) => redis.del(presenceKey(sessionId)))
}

export interface LiveSnapshot {
  /** Approximate. Named so in the interface, because it is. */
  active: number
  byPath: { path: string; count: number }[]
  byDevice: { device: string; count: number }[]
  checkedAt: Date
  /** False when Redis is unavailable, so the panel can say so plainly. */
  available: boolean
}

/**
 * The current picture.
 *
 * `SCAN` rather than `KEYS`: the latter blocks Redis for the whole sweep, and
 * a cache shared with rate limiting and page caching is not a thing to block
 * because an admin page is open.
 */
export async function liveSnapshot(): Promise<LiveSnapshot> {
  const result = await withRedis(async (redis) => {
    const prefix = redis.options.keyPrefix ?? ""
    const found: string[] = []
    let cursor = "0"
    // Bounded: a few passes at a time, and never more than a thousand keys.
    // A live panel does not need to be exact, and an unbounded sweep on a busy
    // site is a self-inflicted outage.
    do {
      const [next, batch] = await redis.scan(cursor, "MATCH", `${prefix}${PRESENCE_SCAN}`, "COUNT", 200)
      cursor = next
      found.push(...batch)
    } while (cursor !== "0" && found.length < 1000)

    if (found.length === 0) return { values: [] as (string | null)[] }
    const unprefixed = found.map((key) => (prefix && key.startsWith(prefix) ? key.slice(prefix.length) : key))
    const values = await redis.mget(...unprefixed)
    return { values }
  })

  if (!result) {
    return { active: 0, byPath: [], byDevice: [], checkedAt: new Date(), available: false }
  }

  const paths = new Map<string, number>()
  const devices = new Map<string, number>()
  let active = 0

  for (const value of result.values) {
    if (!value) continue
    active += 1
    try {
      const presence = JSON.parse(value) as LivePresence
      paths.set(presence.path, (paths.get(presence.path) ?? 0) + 1)
      devices.set(presence.device, (devices.get(presence.device) ?? 0) + 1)
    } catch {
      // A malformed entry still counts as somebody present; it just cannot
      // say where they are.
    }
  }

  const sortDescending = <T extends { count: number }>(rows: T[]) => rows.sort((a, b) => b.count - a.count)

  return {
    active,
    byPath: sortDescending([...paths].map(([path, count]) => ({ path, count }))).slice(0, 12),
    byDevice: sortDescending([...devices].map(([device, count]) => ({ device, count }))),
    checkedAt: new Date(),
    available: true,
  }
}
