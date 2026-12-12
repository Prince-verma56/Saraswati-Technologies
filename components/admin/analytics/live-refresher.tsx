"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"

/**
 * Re-requests the live page on a fixed interval.
 *
 * A server refresh rather than a WebSocket: presence changes on a 90-second
 * expiry, so a 25-second poll is already finer-grained than the data, and
 * standing up a socket server to deliver a number that stale would be
 * infrastructure bought for nothing.
 *
 * It stops while the tab is hidden. An admin panel left open in a background
 * tab overnight should not spend the night polling.
 */
export function LiveRefresher({ seconds }: { seconds: number }) {
  const router = useRouter()
  const [countdown, setCountdown] = React.useState(seconds)

  React.useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState !== "visible") return
      setCountdown((value) => {
        if (value <= 1) {
          router.refresh()
          return seconds
        }
        return value - 1
      })
    }, 1000)
    return () => clearInterval(tick)
  }, [router, seconds])

  return (
    <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
      <RefreshCw className="size-3" aria-hidden />
      Refreshing in {countdown}s
      <button
        type="button"
        onClick={() => {
          router.refresh()
          setCountdown(seconds)
        }}
        className="ml-1 rounded font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Refresh now
      </button>
    </p>
  )
}
