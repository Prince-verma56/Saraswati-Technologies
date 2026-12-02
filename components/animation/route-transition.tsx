"use client"

import * as React from "react"

let hasMountedOnce = false

/**
 * Page-content transition for client-side navigations only (~380 ms: opacity and
 * a 12 px rise). The header and footer live outside the template, so they stay
 * perfectly still. The first document render is untouched so server HTML paints
 * (and counts for LCP) immediately. Navigations to a #hash use an opacity-only
 * variant so the target section is measured at its final position.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const [variant] = React.useState<"none" | "rise" | "fade">(() => {
    if (!hasMountedOnce) return "none"
    return typeof window !== "undefined" && window.location.hash ? "fade" : "rise"
  })

  React.useEffect(() => {
    hasMountedOnce = true
  }, [])

  return (
    <div
      className={
        variant === "rise"
          ? "route-enter flex flex-1 flex-col"
          : variant === "fade"
            ? "route-fade flex flex-1 flex-col"
            : "flex flex-1 flex-col"
      }
    >
      {children}
    </div>
  )
}
