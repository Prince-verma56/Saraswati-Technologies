"use client"

import * as React from "react"
import Lenis, { type ScrollToOptions } from "lenis"
import { gsap, ScrollTrigger } from "@/lib/animation/gsap"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { clearStrandedScrollLock, diagnoseScrollLock, mayBeLocked, readScrollLock, STRANDED_CONFIRMATIONS } from "@/lib/scroll-health"

interface SmoothScrollProviderProps {
  children: React.ReactNode
  enabled?: boolean
}

interface SmoothScrollContextValue {
  scrollTo: (target: number | string | Element, options?: ScrollToOptions) => void
  /** Re-measure the scroll limit after the page's content has changed. */
  resize: () => void
}

const SmoothScrollContext = React.createContext<SmoothScrollContextValue | null>(null)


/**
 * Repairs a page scroll lock that nothing on screen justifies.
 *
 * This is deliberately independent of Lenis. A reader with
 * `prefers-reduced-motion` never gets a Lenis instance, but they can still be
 * left with a page frozen by an overlay's stale `overflow: hidden` — so the
 * repair has to run for them too. See lib/scroll-health.ts for why the lock
 * can be stranded in the first place.
 *
 * Checks run on a slow timer and, more usefully, whenever the reader actually
 * tries to scroll — that is the strongest signal the page is stuck, and it
 * makes recovery feel immediate instead of waiting out the interval. A healthy
 * page costs three attribute reads per check and never reaches
 * `getComputedStyle`.
 */
function useScrollLockRepair(onRepaired: () => void) {
  React.useEffect(() => {
    let strandedCount = 0
    let lastInputCheck = 0

    const check = () => {
      if (!mayBeLocked(document)) {
        strandedCount = 0
        return
      }
      if (!diagnoseScrollLock(readScrollLock(document)).isStranded) {
        strandedCount = 0
        return
      }
      // Confirmed over consecutive checks, so a lock the library is already
      // putting down is never fought.
      strandedCount += 1
      if (strandedCount < STRANDED_CONFIRMATIONS) return
      strandedCount = 0
      clearStrandedScrollLock(document)
      onRepaired()
    }

    const onAttemptedScroll = () => {
      const now = performance.now()
      if (now - lastInputCheck < 150) return
      lastInputCheck = now
      check()
    }

    const timer = window.setInterval(check, 600)
    window.addEventListener("wheel", onAttemptedScroll, { passive: true })
    window.addEventListener("touchmove", onAttemptedScroll, { passive: true })
    window.addEventListener("keydown", onAttemptedScroll, { passive: true })

    return () => {
      window.clearInterval(timer)
      window.removeEventListener("wheel", onAttemptedScroll)
      window.removeEventListener("touchmove", onAttemptedScroll)
      window.removeEventListener("keydown", onAttemptedScroll)
    }
    // `onRepaired` is a stable callback from the provider, so the listeners are
    // attached once for the life of the page.
  }, [onRepaired])
}

/** One app-level Lenis instance synchronized to GSAP's single ticker. */
export function SmoothScrollProvider({
  children,
  enabled = true,
}: SmoothScrollProviderProps) {
  const prefersReducedMotion = useReducedMotion()
  const lenisRef = React.useRef<Lenis | null>(null)

  // Runs whether or not Lenis is active, so reduced-motion readers are covered.
  useScrollLockRepair(React.useCallback(() => {
    const lenis = lenisRef.current
    if (!lenis) return
    lenis.resize()
    lenis.start()
  }, []))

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

    // Lenis pauses while the preloader holds the page or an overlay locks it; on
    // release it re-measures so its target matches reality.
    //
    // The test is "is the document actually locked", not "is some overlay open",
    // and the two are not the same: a drawer, the search overlay and a select's
    // listbox all take the scroll lock, while a navigation menu or a tooltip
    // opens without one. Asking the document directly keeps Lenis from driving
    // `scrollTo` against a locked body — it would otherwise fight the lock for
    // as long as a select is open — without freezing the page under overlays
    // that are happy to be scrolled away from. `mayBeLocked` is three attribute
    // reads, so this stays cheap enough for the mutation observers below.
    let stopped = false
    const syncPreloaderScrollState = () => {
      const shouldStop =
        document.documentElement.dataset.sitePreloaderActive === "true" || mayBeLocked(document)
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
    // `style` and Base UI's marker are watched too, because the scroll lock is
    // written straight onto the document rather than announced by an overlay.
    preloaderObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-site-preloader-active", "style", "data-base-ui-scroll-locked"],
    })
    const modalObserver = new MutationObserver(syncPreloaderScrollState)
    modalObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-open"] })
    // `<body>` carries the lock itself. Watched without `subtree`, because every
    // open popup rewrites its own inline style as it repositions.
    const bodyStyleObserver = new MutationObserver(syncPreloaderScrollState)
    bodyStyleObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] })
    syncPreloaderScrollState()

    // A tab restored from BFCache or made visible after a device sleep can
    // otherwise retain a stale stopped state from the loading curtain.
    const recoverScrollState = () => {
      if (document.visibilityState === "visible") syncPreloaderScrollState()
    }
    window.addEventListener("pageshow", recoverScrollState)
    window.addEventListener("focus", recoverScrollState)
    document.addEventListener("visibilitychange", recoverScrollState)

    // Self-healing watchdog for Lenis itself: whatever path might ever leave it
    // stopped with no curtain and no open dialog (a missed mutation, an
    // interrupted close animation, an extension poking the DOM), this starts it
    // again. The document's own scroll lock is repaired separately, by
    // `useScrollLockRepair`, which runs even when Lenis does not.
    const watchdog = window.setInterval(() => {
      if (stopped) syncPreloaderScrollState()
    }, 600)

    // Lenis derives its scroll limit from `<html>`, and watches it with a
    // ResizeObserver — but `<html>` is sized by the initial containing block, so
    // it does not resize when the App Router swaps one page's content for
    // another's, or when a panel below the fold expands. The limit then stays at
    // the previous measurement: navigate from a short route to a long one and
    // the page stops dead at the old route's maximum, thousands of pixels from
    // the bottom, which reads exactly like "scrolling stopped working".
    //
    // `<body>` is the element that actually grows, so it is watched here. Only a
    // real change in height re-measures, and the work is debounced, because
    // `lenis.resize()` snaps `targetScroll` back to the real position and would
    // otherwise kill the reader's momentum mid-flick.
    let lastBodyHeight = document.body.scrollHeight
    let resizeTimer = 0
    const bodyResizeObserver = new ResizeObserver(() => {
      const height = document.body.scrollHeight
      if (height === lastBodyHeight) return
      lastBodyHeight = height
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => lenis.resize(), 120)
    })
    bodyResizeObserver.observe(document.body)

    const tickerCallback = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tickerCallback)

    return () => {
      preloaderObserver.disconnect()
      modalObserver.disconnect()
      bodyStyleObserver.disconnect()
      bodyResizeObserver.disconnect()
      window.clearTimeout(resizeTimer)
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

  const resize = React.useCallback(() => {
    lenisRef.current?.resize()
  }, [])

  const value = React.useMemo(() => ({ scrollTo, resize }), [scrollTo, resize])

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
