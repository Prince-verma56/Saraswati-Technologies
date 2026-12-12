"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Keeps a server-rendered report current without a manual reload.
 *
 * ## The case this exists for
 *
 * Every analytics page is `instant = false`, so it queries PostgreSQL on each
 * request — a browser refresh has always shown the truth. What it did not
 * cover is the way these pages are actually used: a product added in one tab,
 * then a switch to the admin tab expecting to see it. Nothing re-rendered, so
 * the figures looked stuck and the tracking looked broken.
 *
 * So this refreshes on two triggers:
 *
 *  - **when the tab becomes visible**, which is the one that matters — coming
 *    back to this tab is the moment somebody wants current numbers;
 *  - **on an interval**, for a dashboard left open on a second screen.
 *
 * `router.refresh()` re-runs the server component and replaces the data in
 * place. It does not reset scroll, lose the date filter, or interrupt typing,
 * which a full reload would do.
 *
 * Nothing polls while the tab is hidden. A panel left open overnight should
 * not spend the night asking.
 */
export function AutoRefresh({
  seconds = 20,
  className,
}: {
  seconds?: number
  className?: string
}) {
  const router = useRouter()
  const [refreshedAt, setRefreshedAt] = React.useState<number | null>(null)
  const [elapsed, setElapsed] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false

    const refresh = () => {
      if (cancelled || document.visibilityState !== "visible") return
      router.refresh()
      setRefreshedAt(Date.now())
      setElapsed(0)
    }

    // Returning to the tab is the moment the numbers are wanted.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }

    document.addEventListener("visibilitychange", onVisible)
    const interval = setInterval(refresh, seconds * 1000)
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") setElapsed((value) => value + 1)
    }, 1000)

    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisible)
      clearInterval(interval)
      clearInterval(tick)
    }
  }, [router, seconds])

  return (
    <button
      type="button"
      onClick={() => {
        router.refresh()
        setRefreshedAt(Date.now())
        setElapsed(0)
      }}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-[#eef2f8] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className
      )}
      title={`Reads the database again. Happens by itself every ${seconds}s and whenever you return to this tab.`}
    >
      <RefreshCw className="size-3" aria-hidden />
      {refreshedAt === null ? "Live" : elapsed < 3 ? "Updated just now" : `Updated ${elapsed}s ago`}
    </button>
  )
}
