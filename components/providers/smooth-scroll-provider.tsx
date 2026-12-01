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
      // A slightly lower interpolation gives wheel input a calmer, more even settle.
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
      touchMultiplier: 1,
      wheelMultiplier: 0.9,
      anchors: false,
      autoRaf: false,
      allowNestedScroll: false,
      prevent: (node) => node.closest("[data-lenis-prevent]") !== null,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
    })

    lenisRef.current = lenis
    lenis.on("scroll", ScrollTrigger.update)

    const syncPreloaderScrollState = () => {
      if (document.documentElement.dataset.sitePreloaderActive === "true") {
        lenis.stop()
      } else {
        lenis.start()
      }
    }
    const preloaderObserver = new MutationObserver(syncPreloaderScrollState)
    preloaderObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-site-preloader-active"],
    })
    syncPreloaderScrollState()

    const tickerCallback = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tickerCallback)

    return () => {
      preloaderObserver.disconnect()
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
