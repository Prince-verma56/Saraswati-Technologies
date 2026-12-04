"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useSmoothScroll } from "@/components/providers/smooth-scroll-provider"
import { announceNavigationStart } from "@/components/animation/route-progress"

function decodeHash(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return hash.slice(1)
  }
}

/** Coordinates internal route changes and hash scrolling with the fixed header. */
export function RouteScrollManager() {
  const router = useRouter()
  const pathname = usePathname()
  const { scrollTo, resize } = useSmoothScroll()
  const prefersReducedMotion = useReducedMotion()
  const previousPathname = React.useRef(pathname)
  const isHistoryNavigation = React.useRef(false)
  const cancelPendingHash = React.useRef<(() => void) | null>(null)

  const scrollToHash = React.useCallback((hash: string) => {
    if (!hash || hash === "#") return
    cancelPendingHash.current?.()

    const targetId = decodeHash(hash)
    // Numeric targets only: Lenis applies CSS scroll-margin/scroll-padding to element
    // targets, which would stack with this explicit header offset.
    const targetTop = (target: HTMLElement) => {
      const headerHeight = document.getElementById("site-header")?.getBoundingClientRect().height ?? 0
      return Math.max(0, target.getBoundingClientRect().top + window.scrollY - (headerHeight + 16))
    }
    const findAndScroll = () => {
      const target = document.getElementById(targetId)
      if (!target) return false

      scrollTo(targetTop(target), {
        duration: 0.68,
        immediate: prefersReducedMotion,
        onComplete: () => {
          // Late layout (fonts, images, reveals) can move the target; correct once.
          const drift = targetTop(target) - window.scrollY
          if (Math.abs(drift) > 4) scrollTo(targetTop(target), { immediate: true })
        },
      })
      return true
    }

    if (findAndScroll()) return

    let finished = false
    let timeoutId = 0
    const observer = new MutationObserver(() => {
      if (!finished && findAndScroll()) finish()
    })
    const finish = () => {
      finished = true
      observer.disconnect()
      window.clearTimeout(timeoutId)
      if (cancelPendingHash.current === cleanup) cancelPendingHash.current = null
    }
    const cleanup = () => finish()

    observer.observe(document.body, { childList: true, subtree: true })
    timeoutId = window.setTimeout(finish, 2400)
    cancelPendingHash.current = cleanup
  }, [prefersReducedMotion, scrollTo])

  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      ) return

      const clickedElement = event.target
      if (!(clickedElement instanceof Element)) return
      const anchor = clickedElement.closest<HTMLAnchorElement>("a[href]")
      if (!anchor || anchor.target && anchor.target !== "_self" || anchor.hasAttribute("download")) return

      const destination = new URL(anchor.href, window.location.href)
      if (destination.origin !== window.location.origin) return

      const current = new URL(window.location.href)
      const samePath = destination.pathname === current.pathname
      if (samePath && !destination.hash) {
        if (destination.search !== current.search) return
        if (current.hash) {
          event.preventDefault()
          router.push(`${destination.pathname}${destination.search}`, { scroll: false })
          scrollTo(0, { immediate: true })
          return
        }
        if (window.scrollY > 0) {
          event.preventDefault()
          scrollTo(0, { immediate: true })
        }
        return
      }
      if (!destination.hash && samePath) return

      event.preventDefault()
      const href = `${destination.pathname}${destination.search}${destination.hash}`
      if (!samePath) announceNavigationStart(destination.pathname)
      router.push(href, { scroll: false })

      if (destination.hash && samePath) {
        requestAnimationFrame(() => scrollToHash(destination.hash))
      }
    }

    document.addEventListener("click", handleClick, true)
    return () => document.removeEventListener("click", handleClick, true)
  }, [router, scrollTo, scrollToHash])

  React.useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname

    // The new route is a different length from the old one, so the smooth
    // scroller's limit is stale the moment the content swaps. The provider also
    // watches the body, but that is debounced; re-measuring here means the very
    // first flick after a navigation already has the right limit instead of
    // stopping at the previous page's maximum. Two frames, so the measurement
    // reads the new page's layout rather than the outgoing one's.
    const remeasure = requestAnimationFrame(() => requestAnimationFrame(resize))

    if (isHistoryNavigation.current) {
      isHistoryNavigation.current = false
      if (window.location.hash) scrollToHash(window.location.hash)
      return () => cancelAnimationFrame(remeasure)
    }

    if (window.location.hash) {
      scrollToHash(window.location.hash)
    } else {
      scrollTo(0, { immediate: true })
    }

    return () => cancelAnimationFrame(remeasure)
  }, [pathname, resize, scrollTo, scrollToHash])

  React.useEffect(() => {
    const handleHistoryNavigation = () => {
      isHistoryNavigation.current = true
      if (window.location.hash) {
        scrollToHash(window.location.hash)
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => scrollTo(window.scrollY, { immediate: true }))
        })
      }
      window.setTimeout(() => { isHistoryNavigation.current = false }, 600)
    }

    const handleHashChange = () => scrollToHash(window.location.hash)
    window.addEventListener("popstate", handleHistoryNavigation)
    window.addEventListener("hashchange", handleHashChange)

    if (window.location.hash) scrollToHash(window.location.hash)

    return () => {
      window.removeEventListener("popstate", handleHistoryNavigation)
      window.removeEventListener("hashchange", handleHashChange)
      cancelPendingHash.current?.()
    }
  }, [scrollTo, scrollToHash])

  return null
}
