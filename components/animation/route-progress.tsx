"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { gsap } from "@/lib/animation/gsap"

/** Dispatched (with the destination pathname as detail) when an in-app navigation starts. */
export const NAVIGATION_START_EVENT = "saraswati:navigation-start"

export function announceNavigationStart(pathname: string) {
  window.dispatchEvent(new CustomEvent<string>(NAVIGATION_START_EVENT, { detail: pathname }))
}

/**
 * Thin top progress indicator for navigations that are genuinely pending. It only
 * appears if the new route has not committed within 120 ms, so instant local
 * navigations never flash anything. It completes when the pathname changes.
 */
export function RouteProgress() {
  const pathname = usePathname()
  const barRef = React.useRef<HTMLDivElement>(null)
  const pending = React.useRef<{ timer?: number; active: boolean; shown: boolean }>({ active: false, shown: false })

  React.useEffect(() => {
    const bar = barRef.current
    const state = pending.current
    const onStart = (event: Event) => {
      const destination = (event as CustomEvent<string>).detail
      if (!bar || destination === window.location.pathname) return
      window.clearTimeout(state.timer)
      state.active = true
      state.shown = false
      state.timer = window.setTimeout(() => {
        if (!state.active) return
        state.shown = true
        gsap.killTweensOf(bar)
        gsap.fromTo(bar, { scaleX: 0, autoAlpha: 1 }, { scaleX: 0.82, duration: 2.4, ease: "power2.out" })
      }, 120)
    }
    window.addEventListener(NAVIGATION_START_EVENT, onStart)
    return () => {
      window.removeEventListener(NAVIGATION_START_EVENT, onStart)
      window.clearTimeout(state.timer)
    }
  }, [])

  React.useEffect(() => {
    const bar = barRef.current
    const state = pending.current
    if (!bar || !state.active) return
    state.active = false
    window.clearTimeout(state.timer)
    if (!state.shown) return
    gsap.killTweensOf(bar)
    gsap.timeline()
      .to(bar, { scaleX: 1, duration: 0.22, ease: "power2.out" })
      .to(bar, { autoAlpha: 0, duration: 0.25 }, "+=0.05")
  }, [pathname])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px]">
      <div
        ref={barRef}
        className="h-full origin-left bg-gradient-to-r from-primary via-[#5b8cff] to-brand-violet opacity-0 shadow-[0_0_10px_rgba(23,107,255,0.6)]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  )
}
