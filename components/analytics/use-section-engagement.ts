"use client"

import * as React from "react"
import { getConsent } from "@/lib/analytics/consent"
import { getTracker } from "@/lib/analytics/tracker"

/**
 * Measures how long each marked section was actually looked at.
 *
 * ## Why one observer rather than a wrapper component
 *
 * Every section on this site already renders its own `<section>` with its own
 * layout. Wrapping each one would add a `<div>` inside grids and flex
 * containers that were built without it, and would mean touching every
 * component to add a tracker. Instead a section declares itself with one
 * attribute:
 *
 *     <section data-analytics-section="home.hero" data-analytics-label="Hero">
 *
 * and this hook — mounted once — finds them all and watches them. Adding a
 * section to the reports becomes a one-line change to markup.
 *
 * ## What "engaged" means, precisely
 *
 * The clock for a section runs only while **all** of these hold:
 *
 *   - at least half of it is inside the viewport,
 *   - the browser tab is visible,
 *   - the visitor has moved, scrolled, typed or touched within the idle window.
 *
 * It stops the instant any one of them stops. That is the difference between
 * engaged time and the much easier, much less useful "time between page load
 * and navigation", which counts a tab left open over lunch as an hour of rapt
 * attention.
 *
 * ## Overlapping sections
 *
 * On a tall screen two sections can both be half-visible, and both clocks run.
 * That is deliberate: attributing every moment to exactly one section means
 * inventing a rule for picking a winner, and every such rule is arbitrary.
 * The consequence — section times do not sum to time on page — is documented
 * in the reports rather than hidden by a fudge.
 */

const VISIBILITY_THRESHOLD = 0.5
const IDLE_TIMEOUT_MS = 30_000
const MINIMUM_ENGAGEMENT_MS = 1000

interface SectionState {
  id: string
  label: string
  visible: boolean
  startedAt: number | null
  accumulated: number
}

export function useSectionEngagement(enabled: boolean, pathname: string): void {
  React.useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return
    if (getConsent() !== "granted") return

    const states = new Map<Element, SectionState>()
    let lastActivity = Date.now()
    let idleTimer: ReturnType<typeof setTimeout> | null = null

    const canRun = () => document.visibilityState === "visible" && Date.now() - lastActivity < IDLE_TIMEOUT_MS

    const sync = () => {
      const now = Date.now()
      const allowed = canRun()
      for (const state of states.values()) {
        const shouldRun = allowed && state.visible
        if (shouldRun && state.startedAt === null) {
          state.startedAt = now
        } else if (!shouldRun && state.startedAt !== null) {
          state.accumulated += now - state.startedAt
          state.startedAt = null
        }
      }
    }

    const markActive = () => {
      lastActivity = Date.now()
      if (idleTimer) clearTimeout(idleTimer)
      // Re-check exactly when the idle window closes, so a visitor who stops
      // interacting has their clocks stopped without waiting for another event.
      idleTimer = setTimeout(sync, IDLE_TIMEOUT_MS + 100)
      sync()
    }

    const report = () => {
      sync()
      const tracker = getTracker()
      for (const state of states.values()) {
        if (state.accumulated >= MINIMUM_ENGAGEMENT_MS) {
          tracker.trackSection({ id: state.id, label: state.label, path: pathname, engagedMs: state.accumulated })
        }
        state.accumulated = 0
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const state = states.get(entry.target)
          if (!state) continue
          state.visible = entry.isIntersecting && entry.intersectionRatio >= VISIBILITY_THRESHOLD
        }
        sync()
      },
      { threshold: [0, VISIBILITY_THRESHOLD, 1] }
    )

    /**
     * Finds marked sections and watches any that are new.
     *
     * Re-run on DOM changes because sections arrive late: a lazy component, a
     * tab panel, or content that renders after its data resolves. A section
     * that appears after the first scan would otherwise never be counted.
     */
    const scan = () => {
      const elements = document.querySelectorAll<HTMLElement>("[data-analytics-section]")
      for (const element of elements) {
        if (states.has(element)) continue
        const id = element.dataset.analyticsSection
        if (!id) continue
        states.set(element, {
          id,
          label: element.dataset.analyticsLabel ?? id,
          visible: false,
          startedAt: null,
          accumulated: 0,
        })
        observer.observe(element)
      }
    }

    scan()
    const mutations = new MutationObserver(scan)
    mutations.observe(document.body, { childList: true, subtree: true })

    const activityEvents = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart", "wheel"] as const
    for (const name of activityEvents) window.addEventListener(name, markActive, { passive: true })
    document.addEventListener("visibilitychange", sync)

    // `pagehide` is the last reliable moment on mobile, where `unload` never
    // fires. Without this, the section somebody was reading when they closed
    // the tab is the one that never gets counted.
    const onPageHide = () => report()
    window.addEventListener("pagehide", onPageHide)

    return () => {
      observer.disconnect()
      mutations.disconnect()
      for (const name of activityEvents) window.removeEventListener(name, markActive)
      document.removeEventListener("visibilitychange", sync)
      window.removeEventListener("pagehide", onPageHide)
      if (idleTimer) clearTimeout(idleTimer)
      // Route change: report what this page accumulated before it goes.
      report()
    }
  }, [enabled, pathname])
}
