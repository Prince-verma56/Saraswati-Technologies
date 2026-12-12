import { ATTRIBUTION_PARAMS, sanitisePath, type ClientEventType } from "./events"
import { getConsent } from "./consent"

/**
 * The tracking engine.
 *
 * One instance per page, held at module scope. Everything that could double —
 * React Strict Mode mounting twice, a component remounting, a route
 * transition, hydration — goes through the same guards, because a page view
 * counted twice is a number the owner will act on.
 *
 * Nothing here blocks anything. Events are queued, sent in batches, and lost
 * in silence if they cannot be delivered. A failed beacon must never be the
 * reason a checkout stalls.
 */

const ENDPOINT = "/api/analytics/collect"
const HEARTBEAT_ENDPOINT = "/api/analytics/heartbeat"

/**
 * How often an open, visible page says it is still here.
 *
 * The server expires presence after 90 seconds, so 20 gives three chances to
 * miss one before a real visitor vanishes from the live count.
 */
const HEARTBEAT_INTERVAL_MS = 20_000
const VISITOR_KEY = "st_analytics_visitor"
const SESSION_KEY = "st_analytics_session"

/** A session ends after this much inactivity, which is the usual convention. */
const SESSION_IDLE_MS = 30 * 60 * 1000

/** Batching: whichever comes first. */
const FLUSH_INTERVAL_MS = 10_000
const MAX_QUEUE = 20

/** A session may not fill the table on its own, however long it stays open. */
const MAX_EVENTS_PER_SESSION = 500

interface QueuedEvent {
  id: string
  type: ClientEventType
  path: string
  targetId?: string
  label?: string
  engagedMs?: number
  properties?: Record<string, string | number | boolean>
  at: number
}

interface SessionFacts {
  landingPath: string
  referrerDomain: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  device: "desktop" | "mobile" | "tablet" | "unknown"
  isReturning: boolean
}

interface StoredSession {
  id: string
  lastSeen: number
}

function randomId(): string {
  // crypto.randomUUID is unavailable on insecure origins in some browsers, so
  // getRandomValues is the fallback. Neither derives anything from the device.
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "")
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStore(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Private mode or a full quota. The session becomes per-page rather than
    // per-visit, which degrades the report without breaking the page.
  }
}

class Tracker {
  private queue: QueuedEvent[] = []
  private timer: ReturnType<typeof setInterval> | null = null
  private heartbeat: ReturnType<typeof setInterval> | null = null
  private visitorId = ""
  private sessionId = ""
  private pendingSessionFacts: SessionFacts | null = null
  private started = false
  private eventsThisSession = 0

  /**
   * The last page view, so a remount does not count a second one.
   *
   * Keyed by path and a monotonic navigation counter rather than by path
   * alone, because a visitor genuinely can return to the same page and that
   * is a real second view.
   */
  private lastPageViewKey = ""

  /** Idle sections and duplicate clicks are suppressed per key, briefly. */
  private recentlySent = new Map<string, number>()

  isActive(): boolean {
    return this.started
  }

  /** Begins a session, or resumes one that has not gone idle. */
  start(): void {
    if (this.started || typeof window === "undefined") return
    if (getConsent() !== "granted") return

    this.started = true

    let visitor = readStore(VISITOR_KEY)
    const isReturning = Boolean(visitor)
    if (!visitor) {
      visitor = randomId()
      writeStore(VISITOR_KEY, visitor)
    }
    this.visitorId = visitor

    const now = Date.now()
    let stored: StoredSession | null = null
    try {
      const raw = readStore(SESSION_KEY)
      stored = raw ? (JSON.parse(raw) as StoredSession) : null
    } catch {
      stored = null
    }

    const resumable = stored && now - stored.lastSeen < SESSION_IDLE_MS
    if (resumable && stored) {
      this.sessionId = stored.id
    } else {
      this.sessionId = randomId()
      // Only a genuinely new session reports its own beginning; a resumed one
      // must not overwrite where the visit started.
      this.pendingSessionFacts = this.collectSessionFacts(isReturning)
    }
    this.touchSession()

    this.timer = setInterval(() => this.flush(false), FLUSH_INTERVAL_MS)
    // Presence, for the live panel. Only while the tab is actually visible:
    // a backgrounded tab is not a person looking at the site.
    this.sendHeartbeat()
    this.heartbeat = setInterval(() => this.sendHeartbeat(), HEARTBEAT_INTERVAL_MS)

    // A page being hidden is the last reliable moment there is: on mobile it
    // is often the only one, because `unload` never fires.
    document.addEventListener("visibilitychange", this.onVisibilityChange)
    window.addEventListener("pagehide", this.onPageHide)
  }

  stop(): void {
    if (!this.started) return
    this.started = false
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (this.heartbeat) clearInterval(this.heartbeat)
    this.heartbeat = null
    document.removeEventListener("visibilitychange", this.onVisibilityChange)
    window.removeEventListener("pagehide", this.onPageHide)
    this.queue = []
  }

  private onVisibilityChange = (): void => {
    if (document.visibilityState === "hidden") this.flush(true)
    else this.sendHeartbeat()
  }

  /** Fire-and-forget. A missed beat costs one interval of presence. */
  private sendHeartbeat(): void {
    if (!this.started || document.visibilityState !== "visible") return
    if (getConsent() !== "granted") return
    try {
      void fetch(HEARTBEAT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: this.sessionId, path: window.location.pathname }),
        keepalive: true,
      }).catch(() => undefined)
    } catch {
      // Presence is the least important thing here.
    }
  }

  private onPageHide = (): void => {
    this.flush(true)
  }

  private collectSessionFacts(isReturning: boolean): SessionFacts {
    const params = new URLSearchParams(window.location.search)
    const utm = (name: string) => (params.get(name) ?? "").trim().slice(0, 80)

    let referrerDomain = ""
    try {
      if (document.referrer) {
        const host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, "")
        if (host && host !== window.location.hostname.toLowerCase().replace(/^www\./, "")) {
          referrerDomain = host.slice(0, 120)
        }
      }
    } catch {
      referrerDomain = ""
    }

    return {
      landingPath: sanitisePath(window.location.pathname),
      referrerDomain,
      utmSource: ATTRIBUTION_PARAMS.includes("utm_source") ? utm("utm_source") : "",
      utmMedium: utm("utm_medium"),
      utmCampaign: utm("utm_campaign"),
      device: this.device(),
      isReturning,
    }
  }

  /**
   * Device class from what the browser already offers.
   *
   * Pointer and viewport, not a fingerprint: these are two coarse values every
   * page can see anyway, and the server re-derives its own from the
   * user-agent. This is only a hint for the first batch.
   */
  private device(): SessionFacts["device"] {
    if (typeof window === "undefined") return "unknown"
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false
    const width = window.innerWidth
    if (!coarse) return "desktop"
    return width >= 768 ? "tablet" : "mobile"
  }

  private touchSession(): void {
    writeStore(SESSION_KEY, JSON.stringify({ id: this.sessionId, lastSeen: Date.now() } satisfies StoredSession))
  }

  /** True when this exact thing was sent moments ago. Stops accidental doubles. */
  private isRepeat(key: string, withinMs: number): boolean {
    const now = Date.now()
    const previous = this.recentlySent.get(key)
    if (previous !== undefined && now - previous < withinMs) return true
    this.recentlySent.set(key, now)
    // The map is per page load and keyed by element; trimming keeps it bounded
    // on a long-lived tab.
    if (this.recentlySent.size > 200) {
      for (const [entry, at] of this.recentlySent) {
        if (now - at > 60_000) this.recentlySent.delete(entry)
      }
    }
    return false
  }

  private push(event: Omit<QueuedEvent, "id" | "at">): void {
    if (!this.started || getConsent() !== "granted") return
    if (this.eventsThisSession >= MAX_EVENTS_PER_SESSION) return

    this.eventsThisSession += 1
    this.queue.push({ ...event, id: randomId(), at: Date.now() })
    this.touchSession()
    if (this.queue.length >= MAX_QUEUE) this.flush(false)
  }

  trackPageView(path: string, title: string, navigationIndex: number): void {
    const clean = sanitisePath(path)
    const key = `${clean}#${navigationIndex}`
    // A remount, a Strict Mode double-invoke and hydration all produce the
    // same key; a genuine revisit produces a new navigation index.
    if (key === this.lastPageViewKey) return
    this.lastPageViewKey = key
    this.push({ type: "page_view", path: clean, label: title.slice(0, 200) })
  }

  trackSection(input: { id: string; label: string; path: string; engagedMs: number }): void {
    // Under a second is a scroll passing through, not attention.
    if (input.engagedMs < 1000) return
    this.push({
      type: "section_view",
      path: sanitisePath(input.path),
      targetId: input.id,
      label: input.label.slice(0, 200),
      engagedMs: Math.round(input.engagedMs),
    })
  }

  /**
   * A click, delivered at once rather than with the next batch.
   *
   * Most clicks worth tracking navigate: a product card, a CTA, "Add to Bag".
   * Batching them means the interesting ones are the ones most likely to be
   * lost, because the page is gone before the timer fires. The queue exists
   * to stop a scroll becoming a hundred requests — not to delay the handful
   * of deliberate actions a visit contains.
   *
   * `keepalive` is what lets the request outlive the navigation that follows.
   */
  trackClick(input: {
    id: string
    label: string
    path: string
    event?: ClientEventType
    product?: string
  }): void {
    // A double-click is one intention.
    if (this.isRepeat(`click:${input.id}`, 700)) return
    this.push({
      type: input.event ?? "cta_click",
      path: sanitisePath(input.path),
      targetId: input.id,
      label: input.label.slice(0, 200),
      ...(input.product ? { properties: { product: input.product.slice(0, 120) } } : {}),
    })
    this.flush(false)
  }

  trackCommerce(
    type: Extract<
      ClientEventType,
      "product_view" | "product_config_change" | "cart_add" | "cart_remove" | "cart_view" | "checkout_start" | "payment_method_select"
    >,
    input: { id?: string; label?: string; path?: string; properties?: Record<string, string | number | boolean> }
  ): void {
    this.push({
      type,
      path: sanitisePath(input.path ?? window.location.pathname),
      targetId: input.id,
      label: (input.label ?? "").slice(0, 200),
      properties: input.properties,
    })
  }

  /**
   * A download centre interaction.
   *
   * Delivered at once rather than batched, for the same reason a click is: by
   * the time the batch timer fires the visitor is on Google's servers and the
   * tab that held the queue may be gone.
   *
   * Repeated presses of the same button within a few seconds are one
   * intention, not several — somebody pressing Download twice because nothing
   * seemed to happen has not asked for two copies — so the window here is
   * wider than a click's.
   */
  trackDownload(
    type: Extract<ClientEventType, "download_request" | "download_redirect" | "document_open" | "document_download">,
    input: { id: string; label: string; path?: string; properties?: Record<string, string | number | boolean> }
  ): void {
    if (this.isRepeat(`download:${type}:${input.id}`, 3000)) return
    this.push({
      type,
      path: sanitisePath(input.path ?? window.location.pathname),
      targetId: input.id,
      label: input.label.slice(0, 200),
      properties: input.properties,
    })
    this.flush(false)
  }

  /**
   * Sends what is queued.
   *
   * `sendBeacon` when the page may be going away, because a normal fetch is
   * cancelled by navigation and the last batch of a visit is the one that
   * carries the exit page. `keepalive` fetch otherwise.
   */
  flush(final: boolean): void {
    if (this.queue.length === 0) return
    if (getConsent() !== "granted") {
      this.queue = []
      return
    }

    const payload = {
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      ...(this.pendingSessionFacts ? { session: this.pendingSessionFacts } : {}),
      events: this.queue.slice(0, 30),
    }
    this.queue = this.queue.slice(30)
    this.pendingSessionFacts = null

    const body = JSON.stringify(payload)

    try {
      if (final && typeof navigator.sendBeacon === "function") {
        // A Blob with a JSON type, so the route reads it as JSON rather than
        // as a form part.
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }))
        return
      }
      void fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {
        // Offline, blocked by an extension, or refused. The events are gone,
        // and that is the correct outcome: retrying forever would queue a
        // visitor's whole session in memory to deliver it to a server that
        // may never answer.
      })
    } catch {
      // Delivery is best-effort by design.
    }
  }
}

let instance: Tracker | null = null

/** The one tracker. Created lazily so nothing runs during server rendering. */
export function getTracker(): Tracker {
  if (!instance) instance = new Tracker()
  return instance
}

export type { Tracker }
