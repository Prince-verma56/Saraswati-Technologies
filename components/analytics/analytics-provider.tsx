"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { CLIENT_EVENT_TYPES, type ClientEventType } from "@/lib/analytics/events"
import { getTracker } from "@/lib/analytics/tracker"
import { useConsent } from "./use-consent"
import { useSectionEngagement } from "./use-section-engagement"

/**
 * Mounts the tracker and reports App Router navigations.
 *
 * ## Why a navigation counter rather than the path alone
 *
 * A visitor can genuinely return to a page they have already seen, and that
 * is a real second view. But a remount, React Strict Mode's double invoke and
 * hydration also re-run this effect with the *same* path, and those are not
 * views at all. The counter advances only when `usePathname` actually changes,
 * so the tracker can tell a revisit from a re-render.
 *
 * ## Why it is mounted this high and renders nothing
 *
 * It sits in the public layout so one instance covers every route and survives
 * client navigation. It renders no markup, reads no cookie on the server, and
 * so leaves the 133 prerendered pages exactly as static as they were.
 */
/** Only a type the taxonomy knows; anything else is recorded as a plain CTA. */
function isClientEventType(value: string | undefined): value is ClientEventType {
  return Boolean(value) && (CLIENT_EVENT_TYPES as readonly string[]).includes(value!)
}

export function AnalyticsProvider({ enabled }: { enabled: boolean }) {
  const pathname = usePathname()
  // Read through useSyncExternalStore, so the server snapshot ("unknown")
  // matches the first client render and hydration stays clean.
  const consent = useConsent()

  const granted = enabled && consent === "granted"

  React.useEffect(() => {
    if (!granted) return
    const tracker = getTracker()
    tracker.start()
    return () => {
      // Deliver what is queued; the tracker itself is a singleton and is not
      // torn down, so a route change does not lose a session.
      tracker.flush(true)
    }
  }, [granted])

  // Section engagement, for every element marked in the markup on this route.
  useSectionEngagement(granted, pathname ?? "/")

  // A counter that advances once per real navigation.
  const navigationIndex = React.useRef(0)
  const lastPath = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!granted || !pathname) return
    if (lastPath.current !== pathname) {
      navigationIndex.current += 1
      lastPath.current = pathname
    }
    const tracker = getTracker()
    // The title is set by the metadata of the route that just rendered; a
    // frame's delay lets it settle before it is read.
    const timer = window.setTimeout(() => {
      tracker.trackPageView(pathname, document.title, navigationIndex.current)
      /**
       * A navigation is a delivery boundary.
       *
       * The section hook's cleanup has just run and reported what this page
       * accumulated, so the queue now holds the engagement for a page the
       * visitor has already left. Waiting out the batch interval risks losing
       * it if they leave the site entirely: a client-side route change fires
       * no `pagehide`, so nothing else would push it until the timer or the
       * final beacon, and the final beacon is not guaranteed to run.
       */
      tracker.flush(false)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [granted, pathname])

  /**
   * One delegated listener for every tracked element on the site.
   *
   * ## Why delegation, and why an allowlist
   *
   * Attaching a handler per button would mean touching every component and
   * would miss anything rendered later. One listener on the document catches
   * all of them, including markup that did not exist when the page loaded.
   *
   * It fires **only** for an element carrying `data-analytics-id`. Recording
   * every click on the page would be a behavioural trail nobody asked for, and
   * would fill the table with noise from clicks on paragraphs. Marking the
   * elements worth counting is the whole point: the markup declares what is
   * interesting, and nothing else is collected.
   *
   * Nothing is read from the element but its id and its declared label —
   * never its text content, never a form value, never what was typed.
   */
  React.useEffect(() => {
    if (!granted) return

    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const marked = target.closest<HTMLElement>("[data-analytics-id]")
      if (!marked) return

      const id = marked.dataset.analyticsId
      if (!id) return

      /**
       * `closest` finds the *innermost* marked ancestor, which is the
       * precedence rule this needs: an "Add to Bag" button inside a clickable
       * product card records the button, not the card. Without that, one
       * deliberate action would produce two events of different meanings.
       */
      const declared = marked.dataset.analyticsEvent
      getTracker().trackClick({
        id,
        label: marked.dataset.analyticsLabel ?? "",
        path: window.location.pathname,
        event: isClientEventType(declared) ? declared : "cta_click",
        product: marked.dataset.analyticsProduct,
      })
    }

    // Capture phase, so a handler that stops propagation does not also stop
    // the click being counted.
    document.addEventListener("click", onClick, { capture: true })
    return () => document.removeEventListener("click", onClick, { capture: true })
  }, [granted])

  return null
}
