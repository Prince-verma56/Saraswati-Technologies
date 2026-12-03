"use client"

import * as React from "react"
import Lenis, { type ScrollToOptions } from "lenis"
import { gsap, ScrollTrigger } from "@/lib/animation/gsap"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

interface SmoothScrollProviderProps {
  children: React.ReactNode
  enabled?: boolean
}

interface SmoothScrollContextValue {
  scrollTo: (target: number | string | Element, options?: ScrollToOptions) => void
}

const SmoothScrollContext = React.createContext<SmoothScrollContextValue | null>(null)

/** One app-level Lenis instance synchronized to GSAP's single ticker. */
export function SmoothScrollProvider({
  children,
  enabled = true,
}: SmoothScrollProviderProps) {
  const prefersReducedMotion = useReducedMotion()
  const lenisRef = React.useRef<Lenis | null>(null)

  React.useEffect(() => {
    if (!enabled || prefersReducedMotion) return

    const lenis = new Lenis({
      // Keep wheel input responsive while retaining a soft, controlled settle.
      lerp: 0.12,
      smoothWheel: true,
      syncTouch: false,
      touchMultiplier: 1,
      wheelMultiplier: 1,
      anchors: false,
      autoRaf: false,
      // Inner scroll areas (select lists, drawers, overflow panels) scroll natively
      // instead of having their wheel input captured for the page.
      allowNestedScroll: true,
      prevent: (node) => node.closest("[data-lenis-prevent]") !== null,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
    })

    lenisRef.current = lenis
    lenis.on("scroll", ScrollTrigger.update)
    // Keep Lenis' external clock aligned with GSAP's ticker after long frames.
    gsap.ticker.lagSmoothing(0)

    // Lenis pauses while the preloader holds the page or a modal dialog (drawer, search,
    // mobile menu) locks it; on release it re-measures so its target matches reality.
    const isModalOpen = () => document.querySelector('[role="dialog"][data-open], [role="alertdialog"][data-open]') !== null
    let stopped = false
    const syncPreloaderScrollState = () => {
      const shouldStop = document.documentElement.dataset.sitePreloaderActive === "true" || isModalOpen()
      if (shouldStop && !stopped) {
        lenis.stop()
        stopped = true
      } else if (!shouldStop) {
        if (stopped) lenis.resize()
        lenis.start()
        stopped = false
      }
    }
    const preloaderObserver = new MutationObserver(syncPreloaderScrollState)
    preloaderObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-site-preloader-active"],
    })
    const modalObserver = new MutationObserver(syncPreloaderScrollState)
    modalObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-open"] })
    syncPreloaderScrollState()

    // A tab restored from BFCache or made visible after a device sleep can
    // otherwise retain a stale stopped state from the loading curtain.
    const recoverScrollState = () => {
      if (document.visibilityState === "visible") syncPreloaderScrollState()
    }
    window.addEventListener("pageshow", recoverScrollState)
    window.addEventListener("focus", recoverScrollState)
    document.addEventListener("visibilitychange", recoverScrollState)

    // Self-healing watchdog: whatever path might ever leave Lenis stopped with
    // no curtain and no open dialog (a missed mutation, an interrupted close
    // animation, an extension poking the DOM), this puts scrolling back within
    // 1.5 s. It reads two attributes on a timer — effectively free.
    const watchdog = window.setInterval(() => {
      if (stopped) syncPreloaderScrollState()
    }, 1500)

    const tickerCallback = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tickerCallback)

    return () => {
      preloaderObserver.disconnect()
      modalObserver.disconnect()
      window.clearInterval(watchdog)
      window.removeEventListener("pageshow", recoverScrollState)
      window.removeEventListener("focus", recoverScrollState)
      document.removeEventListener("visibilitychange", recoverScrollState)
      gsap.ticker.remove(tickerCallback)
      lenis.off("scroll", ScrollTrigger.update)
      lenis.destroy()
      if (lenisRef.current === lenis) lenisRef.current = null
    }
  }, [enabled, prefersReducedMotion])

  const scrollTo = React.useCallback(
    (target: number | string | Element, options: ScrollToOptions = {}) => {
      const lenis = lenisRef.current
      if (lenis) {
        if (document.documentElement.dataset.sitePreloaderActive !== "true") {
          lenis.start()
        }
        lenis.scrollTo(target, options)
        return
      }

      if (typeof window === "undefined") return
      const offset = options.offset ?? 0
      const element = typeof target === "string"
        ? document.querySelector<HTMLElement>(target)
        : typeof target === "number"
          ? null
          : target
      const top = typeof target === "number"
        ? target + offset
        : element
          ? element.getBoundingClientRect().top + window.scrollY + offset
          : 0
      window.scrollTo({ top: Number.isFinite(top) ? Math.max(0, top) : 0, behavior: "auto" })
    },
    []
  )

  const value = React.useMemo(() => ({ scrollTo }), [scrollTo])

  return (
    <SmoothScrollContext.Provider value={value}>
      {children}
    </SmoothScrollContext.Provider>
  )
}

export function useSmoothScroll() {
  const context = React.useContext(SmoothScrollContext)
  if (!context) {
    throw new Error("useSmoothScroll must be used within SmoothScrollProvider")
  }
  return context
}
