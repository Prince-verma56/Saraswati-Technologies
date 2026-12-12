"use client"

import * as React from "react"
import { Activity, Monitor, MousePointerClick, Radio, ShoppingBag, Timer, CreditCard, FileText } from "lucide-react"
import { Badge, Panel } from "@/components/admin/ui/primitives"
import { displayName, pageName } from "@/lib/analytics/naming"
import { cn } from "@/lib/utils"

/**
 * Interactions as they arrive.
 *
 * Polls every five seconds and replaces only the list, never the page — so a
 * dashboard left open does not fight with whoever is reading it.
 *
 * ## The light is measured, not decorative
 *
 * "Live" means an event actually arrived in the last minute. A green dot that
 * is green because the component mounted tells you nothing, and would hide
 * exactly the failure it appears to rule out.
 *
 * Polling stops while the tab is hidden. A panel left open overnight should
 * not spend the night asking.
 */

interface FeedEvent {
  id: string
  type: string
  session: string
  path: string
  targetId: string
  label: string
  engagedMs: number
  classification: "visitor" | "internal" | "bot"
  isDemo: boolean
  at: string
}

interface FeedResponse {
  events: FeedEvent[]
  pulse: { lastEventAt: string | null; lastMinute: number; healthy: boolean }
  live: { active: number; available: boolean }
  checkedAt: string
}

const ICONS: Record<string, typeof Activity> = {
  page_view: FileText,
  section_view: Timer,
  cta_click: MousePointerClick,
  cart_add: ShoppingBag,
  cart_remove: ShoppingBag,
  product_view: Monitor,
  product_config_change: Monitor,
  checkout_start: CreditCard,
  payment_method_select: CreditCard,
  payment_initiated: CreditCard,
  payment_succeeded: CreditCard,
}

/**
 * The sentence a row reads as.
 *
 * Written from the visitor's side and leading with the verb, because the
 * useful part of "somebody added SAP HANA to the bag" is the action and the
 * thing — not who. The anonymous reference is real and worth having, but it
 * belongs at the end as metadata, not at the front where the eye lands.
 */
function describe(event: FeedEvent): { verb: string; subject: string } {
  const what = displayName(event.targetId, event.label)
  const page = pageName(event.path)
  switch (event.type) {
    case "page_view":
      return { verb: "Opened", subject: page }
    case "section_view":
      return { verb: `Read for ${Math.round(event.engagedMs / 1000)}s`, subject: what }
    case "cta_click":
      return { verb: "Clicked", subject: what }
    case "cart_add":
      return { verb: "Added to the bag", subject: what }
    case "cart_remove":
      return { verb: "Removed from the bag", subject: what }
    case "product_view":
      return { verb: "Viewed product", subject: what }
    case "product_config_change":
      return { verb: "Changed configuration", subject: what }
    case "checkout_start":
      return { verb: "Started checkout", subject: page }
    case "payment_method_select":
      return { verb: "Chose payment method", subject: what }
    case "payment_initiated":
      return { verb: "Began payment", subject: what }
    case "payment_succeeded":
      return { verb: "Completed payment", subject: what }
    default:
      return { verb: event.type.replace(/_/g, " "), subject: what }
  }
}

function relative(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (seconds < 5) return "just now"
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  return `${Math.floor(seconds / 3600)}h ago`
}

export function ActivityFeed({
  intervalSeconds = 5,
  classification,
}: {
  intervalSeconds?: number
  /** Shows the same traffic class the page's figures are counting. */
  classification?: string
}) {
  const [data, setData] = React.useState<FeedResponse | null>(null)
  const [error, setError] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())

  React.useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const query = classification ? `?traffic=${encodeURIComponent(classification)}` : ""
        const response = await fetch(`/api/admin/analytics/activity${query}`, { cache: "no-store" })
        if (!response.ok) throw new Error(String(response.status))
        const body = (await response.json()) as FeedResponse
        if (!cancelled) {
          setData(body)
          setError(false)
          setNow(Date.now())
        }
      } catch {
        // A failed poll is not a failed dashboard; the last snapshot stays.
        if (!cancelled) setError(true)
      }
    }

    void load()
    const timer = setInterval(load, intervalSeconds * 1000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      cancelled = true
      clearInterval(timer)
      clearInterval(tick)
    }
  }, [intervalSeconds, classification])

  const pulse = data?.pulse
  const live = data?.live

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "inline-block size-2 rounded-full",
              pulse?.healthy ? "animate-pulse bg-emerald-500" : "bg-[#c3ccdb]"
            )}
            aria-hidden
          />
          Live activity
        </span>
      }
      description={
        pulse
          ? pulse.healthy
            ? `${pulse.lastMinute} event${pulse.lastMinute === 1 ? "" : "s"} in the last minute`
            : pulse.lastEventAt
              ? `Quiet — last event ${relative(pulse.lastEventAt, now)}`
              : "Nothing has been recorded yet"
          : "Connecting…"
      }
      actions={
        <>
          {live && (
            <Badge tone={live.available ? (live.active > 0 ? "green" : "neutral") : "amber"}>
              <Radio className="size-3" aria-hidden /> {live.available ? `${live.active} active` : "cache down"}
            </Badge>
          )}
          {error && <Badge tone="red">Feed error</Badge>}
        </>
      }
    >
      {!data ? (
        <ul className="space-y-2" aria-busy>
          {Array.from({ length: 5 }, (_, index) => (
            <li key={index} className="h-10 animate-pulse rounded-lg bg-[#eef2f8]" />
          ))}
        </ul>
      ) : data.events.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted-foreground">
          No interactions recorded yet. The feed updates by itself when one arrives.
        </p>
      ) : (
        <ol className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
          {data.events.map((event) => {
            const Icon = ICONS[event.type] ?? Activity
            const sentence = describe(event)
            return (
              <li
                key={event.id}
                className="flex items-start gap-2.5 rounded-lg border border-[#edf1f7] bg-[#fbfcfe] px-3 py-2"
              >
                <Icon className="mt-0.5 size-3.5 shrink-0 text-[#1559d6]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-ink">
                    <span className="font-semibold">{sentence.verb}</span>{" "}
                    <span className="text-muted-foreground">{sentence.subject}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span>{relative(event.at, now)}</span>
                    <span className="truncate">{event.path}</span>
                    {event.classification !== "visitor" && (
                      <span className="rounded bg-[#eef2f8] px-1.5 py-px font-medium capitalize">
                        {event.classification}
                      </span>
                    )}
                    {event.isDemo && (
                      <span className="rounded bg-[#fff6e6] px-1.5 py-px font-medium text-[#9a5b00]">demo</span>
                    )}
                    {/* The anonymous reference, last and quiet: useful for
                        following one visitor down the feed, and nothing else. */}
                    <span className="ml-auto font-mono text-[10px] text-muted-foreground/70" title="Anonymous session reference">
                      {event.session}
                    </span>
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {data && (
        <p className="mt-3 border-t border-[#edf1f7] pt-3 text-[11px] text-muted-foreground">
          Updated {relative(data.checkedAt, now)} · refreshes every {intervalSeconds}s · anonymous session references
          only, no personal data
        </p>
      )}
    </Panel>
  )
}
