"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { gsap, ScrollTrigger, SplitText } from "@/lib/animation/gsap"
import { motionConfig, type MotionPreset } from "@/lib/animation/motion-config"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { getSiteIntroState, holdSiteIntro, SITE_INTRO_REVEAL_EVENT } from "@/components/site/site-intro"

interface MotionSurfaceProps {
  children: React.ReactNode
}

type RevealEntry = {
  element: HTMLElement
  timeline: gsap.core.Timeline
  trigger?: ScrollTrigger
  delay: number
  state: "pending" | "queued"
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

/**
 * True once the first document (server-rendered) load has been enhanced.
 * Later runs come from client-side navigations, where newly committed content
 * can be prepared before the browser paints it.
 */
let documentEnhanced = false

/**
 * With Cache Components the page subtree can hydrate in a later pass than this
 * layout-level surface. Writing start styles (or splitting text) on server HTML
 * that React has not claimed yet causes hydration mismatches, so every target is
 * checked for React's fiber key before it is touched.
 */
function isHydrated(element: Element) {
  for (const key in element) {
    if (key.startsWith("__reactFiber$")) return true
  }
  return false
}

/**
 * Shared, route-scoped reveal system.
 *
 * Visibility contract (fixes the historical "invisible until late" bugs):
 * - Server HTML is always visible. On the first document load, anything already
 *   in or above the viewport is left untouched, so LCP and reading are never delayed.
 * - Only targets below the viewport receive a hidden start state, and they are
 *   revealed as their top edge crosses `top 94%` — before the reader reaches them.
 * - On client navigations the new page is prepared in a layout effect (before
 *   paint), so the masthead can play a designed entrance without a flash.
 * - A sweep on every `scrollEnd`/`refresh` force-plays any pending reveal that is
 *   on screen, so stale trigger positions can never strand hidden content.
 * - Reduced motion: nothing is hidden or animated.
 */
export function MotionSurface({ children }: MotionSurfaceProps) {
  const pathname = usePathname()
  const reducedMotion = useReducedMotion()
  const surfaceRef = React.useRef<HTMLDivElement>(null)

  useIsomorphicLayoutEffect(() => {
    const surface = surfaceRef.current
    if (!surface || reducedMotion) {
      documentEnhanced = true
      return
    }

    // Marked only once initialisation really runs (see start()), so React
    // StrictMode's double effect in development cannot misclassify the first load.
    const isFirstDocumentRun = !documentEnhanced

    let disposed = false
    let context: gsap.Context | undefined
    const entries = new Map<HTMLElement, RevealEntry>()
    const queue: RevealEntry[] = []
    let queueFrame = 0
    let refreshTimer: number | undefined
    let initialized = false
    const cleanups: Array<() => void> = []
    /** On-screen entrances prepared under the preloader, released as it lifts. */
    let heldForCurtain: RevealEntry[] | null = null
    /**
     * Head start given to the hero's own entrance before the sections below it
     * begin. Applied whether this surface was held under the curtain or only
     * reached it mid-lift, so the hand-over reads the same either way.
     */
    const CURTAIN_HANDOFF = 0.45
    /** Entrance offset for on-screen targets on the first load under a curtain. */
    let firstLoadOnScreenDelay = 0

    const viewportHeight = () => window.innerHeight || document.documentElement.clientHeight

    const isBelowViewport = (element: HTMLElement) =>
      element.getBoundingClientRect().top > viewportHeight() * 0.96

    const isOnScreen = (element: HTMLElement) => {
      const bounds = element.getBoundingClientRect()
      return bounds.top < viewportHeight() && bounds.bottom > 0
    }

    const flushQueue = () => {
      queueFrame = 0
      queue
        .sort((a, b) => a.element.getBoundingClientRect().top - b.element.getBoundingClientRect().top)
        .forEach((entry, index) => {
          entry.timeline.delay(entry.delay + index * motionConfig.stagger.queue)
          entry.timeline.play()
        })
      queue.length = 0
    }

    const enqueue = (entry: RevealEntry, instant = false) => {
      if (entry.state !== "pending") return
      entry.state = "queued"
      entry.trigger?.kill()
      if (instant) {
        entry.timeline.progress(1)
        return
      }
      queue.push(entry)
      if (!queueFrame) queueFrame = requestAnimationFrame(flushQueue)
    }

    const sweep = () => {
      entries.forEach((entry) => {
        if (entry.state === "pending" && entry.element.isConnected && isOnScreen(entry.element)) {
          enqueue(entry)
        }
      })
    }

    const queueRefresh = () => {
      if (disposed) return
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        if (!disposed) ScrollTrigger.refresh()
      }, 120)
    }

    /** Builds the paused entrance timeline for one target, or null when not applicable. */
    const buildTimeline = (element: HTMLElement, preset: MotionPreset): gsap.core.Timeline | null => {
      const timeline = gsap.timeline({ paused: true })

      switch (preset) {
        case "lines":
        case "textLineReveal": {
          if (!element.textContent?.trim()) return null
          const split = SplitText.create(element, {
            type: "lines",
            mask: "lines",
            linesClass: "st-line",
            aria: "auto",
          })
          if (split.lines.length === 0) {
            split.revert()
            return null
          }
          // Lines flip up out of their masks with a slight 3D tilt.
          gsap.set(split.lines, { yPercent: 115, rotateX: -32, transformPerspective: 900, transformOrigin: "50% 100%" })
          timeline.to(split.lines, {
            yPercent: 0,
            rotateX: 0,
            duration: motionConfig.duration.lines,
            stagger: motionConfig.stagger.lines,
            ease: motionConfig.easing.mask,
          })
          timeline.eventCallback("onComplete", () => split.revert())
          return timeline
        }

        case "wordReveal": {
          const words = element.querySelectorAll<HTMLElement>(".word-reveal-word")
          if (words.length === 0) return null
          gsap.set(words, { yPercent: 112 })
          timeline.to(words, {
            yPercent: 0,
            duration: motionConfig.duration.wordReveal,
            stagger: motionConfig.stagger.words,
            ease: motionConfig.easing.mask,
            clearProps: "transform",
          })
          return timeline
        }

        case "wordmark": {
          const letters = element.querySelectorAll<HTMLElement>("[data-wordmark-letter]")
          if (letters.length === 0) return null
          gsap.set(letters, { yPercent: 105 })
          timeline.to(letters, {
            yPercent: 0,
            duration: motionConfig.duration.wordmark,
            stagger: { each: motionConfig.stagger.letters, from: "center" },
            ease: motionConfig.easing.mask,
            clearProps: "transform",
          })
          return timeline
        }

        case "clipReveal": {
          const radius = getComputedStyle(element).borderTopLeftRadius || "24px"
          const media = element.querySelector<HTMLElement>("img, video")
          // A frame settle, not a hidden image: ~85 % of the picture is visible from the start.
          gsap.set(element, { clipPath: `inset(7% 5% 7% 5% round ${radius})` })
          if (media) gsap.set(media, { scale: 1.1 })
          timeline.to(element, {
            clipPath: `inset(0% 0% 0% 0% round ${radius})`,
            duration: motionConfig.duration.clipReveal,
            ease: motionConfig.easing.smooth,
            clearProps: "clipPath",
          })
          if (media) {
            timeline.to(media, {
              scale: 1,
              duration: motionConfig.duration.clipReveal + 0.25,
              ease: motionConfig.easing.smooth,
              clearProps: "transform",
            }, 0)
          }
          return timeline
        }

        case "diagonalReveal": {
          const media = element.querySelector<HTMLElement>("img, video")
          gsap.set(element, { clipPath: "polygon(0% 0%, 0% 0%, -30% 100%, -30% 100%)" })
          if (media) gsap.set(media, { scale: 1.12, xPercent: -3 })
          timeline.to(element, {
            clipPath: "polygon(0% 0%, 130% 0%, 100% 100%, -30% 100%)",
            duration: motionConfig.duration.clipReveal,
            ease: motionConfig.easing.wipe,
            clearProps: "clipPath",
          })
          if (media) {
            timeline.to(media, {
              scale: 1,
              xPercent: 0,
              duration: motionConfig.duration.clipReveal + 0.2,
              ease: motionConfig.easing.smooth,
              clearProps: "transform",
            }, 0)
          }
          return timeline
        }

        case "mediaReveal": {
          // Transparent product/infrastructure renders: a weighty settle, no masking.
          gsap.set(element, { autoAlpha: 0, y: 36, scale: 0.94 })
          timeline.to(element, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: motionConfig.duration.imageReveal,
            ease: motionConfig.easing.enter,
            clearProps: "opacity,visibility,transform",
          })
          return timeline
        }

        case "architectureReveal": {
          gsap.set(element, { autoAlpha: 0, y: 28, scale: 0.965, rotateX: 6, transformPerspective: 1200 })
          timeline.to(element, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            rotateX: 0,
            duration: motionConfig.duration.architectureReveal,
            ease: motionConfig.easing.enter,
            clearProps: "opacity,visibility,transform",
          })
          return timeline
        }

        case "drawLine": {
          gsap.set(element, { scaleX: 0, transformOrigin: "0% 50%" })
          timeline.to(element, {
            scaleX: 1,
            duration: motionConfig.duration.drawLine,
            ease: motionConfig.easing.wipe,
            clearProps: "transform",
          })
          return timeline
        }

        case "contentCrossfade": {
          gsap.set(element, { autoAlpha: 0 })
          timeline.to(element, {
            autoAlpha: 1,
            duration: motionConfig.duration.contentCrossfade,
            ease: "power1.out",
            clearProps: "opacity,visibility",
          })
          return timeline
        }

        case "cardRise": {
          // Solution cards: a weighted rise with a slight backward tilt.
          gsap.set(element, { autoAlpha: 0, y: 96, rotateX: 16, scale: 0.96, transformPerspective: 1100, transformOrigin: "50% 100%" })
          timeline.to(element, {
            autoAlpha: 1, y: 0, rotateX: 0, scale: 1, duration: 1.15, ease: "expo.out",
            clearProps: "opacity,visibility,transform",
          })
          return timeline
        }

        case "cardWipe": {
          // Product cards: clip-path wipe only, so Motion keeps sole ownership of
          // the card's transform/opacity for its filter layout animations.
          const radius = getComputedStyle(element).borderTopLeftRadius || "28px"
          const art = element.querySelector<HTMLElement>(".product-art-img")
          gsap.set(element, { clipPath: `inset(100% 0% 0% 0% round ${radius})` })
          if (art) gsap.set(art, { yPercent: 18, scale: 0.9 })
          timeline.to(element, { clipPath: `inset(0% 0% 0% 0% round ${radius})`, duration: 0.95, ease: "power4.out", clearProps: "clipPath" })
          if (art) timeline.to(art, { yPercent: 0, scale: 1, duration: 1.1, ease: "expo.out", clearProps: "transform" }, 0.1)
          return timeline
        }

        case "slideIn": {
          const fromRight = element.dataset.motionFrom !== "left"
          gsap.set(element, { autoAlpha: 0, x: fromRight ? 80 : -80, filter: "blur(6px)" })
          timeline.to(element, {
            autoAlpha: 1, x: 0, filter: "blur(0px)", duration: 1, ease: "expo.out",
            clearProps: "opacity,visibility,transform,filter",
          })
          return timeline
        }

        case "wipeUp": {
          // Directional image wipe from the bottom edge with a counter-scale.
          const radius = getComputedStyle(element).borderTopLeftRadius || "24px"
          const media = element.querySelector<HTMLElement>("img, video")
          gsap.set(element, { clipPath: `inset(100% 0% 0% 0% round ${radius})` })
          if (media) gsap.set(media, { scale: 1.18, yPercent: 6 })
          timeline.to(element, { clipPath: `inset(0% 0% 0% 0% round ${radius})`, duration: 1.3, ease: "power4.inOut", clearProps: "clipPath" })
          if (media) timeline.to(media, { scale: 1, yPercent: 0, duration: 1.6, ease: "expo.out", clearProps: "transform" }, 0.1)
          return timeline
        }

        case "popIn": {
          gsap.set(element, { autoAlpha: 0, scale: 0.86, y: 18 })
          timeline.to(element, {
            autoAlpha: 1, scale: 1, y: 0, duration: 0.8, ease: "back.out(1.6)",
            clearProps: "opacity,visibility,transform",
          })
          return timeline
        }

        case "softReveal":
        default: {
          // Default entrance: rise with a soft focus pull.
          gsap.set(element, { autoAlpha: 0, y: 48, filter: "blur(8px)" })
          timeline.to(element, {
            autoAlpha: 1,
            y: 0,
            filter: "blur(0px)",
            duration: motionConfig.duration.softReveal,
            ease: motionConfig.easing.enter,
            clearProps: "opacity,visibility,transform,filter",
          })
          return timeline
        }
      }
    }

    const createParallax = (element: HTMLElement) => {
      if (window.matchMedia("(max-width: 767px)").matches) return
      const distance = Number(element.dataset.parallax ?? 6)
      gsap.fromTo(
        element,
        { yPercent: -distance / 2 },
        {
          yPercent: distance / 2,
          ease: "none",
          scrollTrigger: {
            trigger: element.parentElement ?? element,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6,
          },
        }
      )
    }

    const registerReveal = (element: HTMLElement, preset: MotionPreset, playNow: boolean) => {
      if (entries.has(element) || !element.isConnected || !isHydrated(element)) return
      const extraDelay = Number(element.dataset.motionDelay ?? 0)

      let timeline: gsap.core.Timeline | null = null
      try {
        timeline = buildTimeline(element, preset)
      } catch {
        gsap.set(element, { clearProps: "opacity,visibility,transform,clipPath" })
        return
      }
      if (!timeline) return

      // On client navigations, on-screen entrances start just after the page fades in;
      // on a first load under the curtain they follow the hero's hand-over beat.
      const curtainDelay = !playNow ? 0 : isFirstDocumentRun ? firstLoadOnScreenDelay : 0.08
      const entry: RevealEntry = { element, timeline, delay: extraDelay + curtainDelay, state: "pending" }
      entries.set(element, entry)

      if (playNow) {
        if (heldForCurtain) {
          heldForCurtain.push(entry)
          return
        }
        enqueue(entry)
        return
      }

      entry.trigger = ScrollTrigger.create({
        trigger: element,
        start: motionConfig.viewport.revealStart,
        once: true,
        onEnter: (self) => {
          const fast = Math.abs(self.getVelocity()) > motionConfig.viewport.fastScrollVelocity
          enqueue(entry, fast)
        },
      })
    }

    /**
     * Decides whether a target may be hidden. First document load: only below the
     * viewport. Client navigation: everything, and on-screen targets play at once.
     */
    const initializeTarget = (element: HTMLElement, allowOnScreen: boolean, fallbackPreset?: MotionPreset) => {
      const preset = (element.dataset.motion as MotionPreset | undefined) ?? fallbackPreset
      if (!preset) return

      if (preset === "gentleParallax") {
        createParallax(element)
        return
      }

      const below = isBelowViewport(element)
      if (!below && !allowOnScreen) return
      // Targets the reader has already scrolled past are never touched.
      if (element.getBoundingClientRect().bottom < 0) return
      registerReveal(element, preset === "staggerReveal" ? "softReveal" : preset, !below)
    }

    /** A stagger container hands each direct child its own reveal (own preset or softReveal). */
    const initializeStaggerChildren = (container: HTMLElement, allowOnScreen: boolean) => {
      Array.from(container.children)
        .filter((child): child is HTMLElement => child instanceof HTMLElement)
        .forEach((child) =>
          initializeTarget(child, allowOnScreen, (container.dataset.motionChildren as MotionPreset | undefined) ?? "softReveal")
        )
    }

    const collectTargets = (root: ParentNode) =>
      Array.from(root.querySelectorAll<HTMLElement>("[data-motion]")).filter(
        (element) => !element.parentElement?.closest("[data-motion]:not([data-motion='staggerReveal'])")
      )

    const initializeAll = (allowOnScreen: boolean) => {
      context = gsap.context(() => {
        // Parallax layers are scrubbed, never hidden, and may sit inside a revealed panel.
        surface
          .querySelectorAll<HTMLElement>("[data-motion='gentleParallax']")
          .forEach((element) => {
            if (isHydrated(element)) createParallax(element)
          })

        collectTargets(surface).forEach((element) => {
          if (element.dataset.motion === "gentleParallax") return
          const owner = element.parentElement?.closest<HTMLElement>("[data-motion]")
          if (owner?.dataset.motion === "staggerReveal") return // handled by owner
          if (element.dataset.motion === "staggerReveal") {
            initializeStaggerChildren(element, allowOnScreen)
            return
          }
          initializeTarget(element, allowOnScreen)
        })
      }, surface)
      initialized = true
      queueRefresh()
    }

    const run = () => {
      if (disposed || !surface.isConnected) return
      try {
        // Under the first-load preloader, on-screen sections can also be prepared
        // hidden and then play as the curtain lifts (no flash: it covers them).
        const curtain = isFirstDocumentRun ? getSiteIntroState() : "none"
        // The sheet is already lifting but still covers the page: start states
        // can be written without a flash, so entrances play rather than being
        // skipped — the case that used to leave the page simply "already there".
        if (curtain === "revealed") firstLoadOnScreenDelay = CURTAIN_HANDOFF
        if (curtain === "waiting") {
          heldForCurtain = []
          const release = () => {
            const held = heldForCurtain ?? []
            heldForCurtain = null
            held.forEach((entry) => {
              entry.delay += CURTAIN_HANDOFF
              enqueue(entry)
            })
          }
          window.addEventListener(SITE_INTRO_REVEAL_EVENT, release, { once: true })
          cleanups.push(() => window.removeEventListener(SITE_INTRO_REVEAL_EVENT, release))
        }
        // On a client navigation the new page is not painted yet, so masthead
        // entrances can start hidden without a flash.
        initializeAll(!isFirstDocumentRun || curtain !== "none")
      } catch {
        context?.revert()
        surface.querySelectorAll<HTMLElement>("[data-motion]").forEach((element) => {
          gsap.set(element, { clearProps: "opacity,visibility,transform,clipPath" })
        })
      }
    }

    if (isFirstDocumentRun) {
      // Line splitting depends on final font metrics (bounded wait), and nothing
      // may be touched before React has hydrated it. Both waits happen while the
      // intro curtain is up, so the curtain is asked to hold until they are done:
      // otherwise the sheet can lift onto a page whose entrances are not built
      // yet, and every one of them is then skipped as too late to hide.
      const releaseIntroHold = holdSiteIntro()
      cleanups.push(releaseIntroHold)
      let started = false
      let attempts = 0
      let retryTimer: number | undefined
      const start = () => {
        if (started || disposed) return
        const pending = Array.from(
          surface.querySelectorAll<HTMLElement>("[data-motion], [data-motion='staggerReveal'] > *")
        ).some((element) => !isHydrated(element))
        if (pending && attempts < 80) {
          attempts += 1
          retryTimer = window.setTimeout(start, 100)
          return
        }
        started = true
        documentEnhanced = true
        // Released after `run()`, not before: `run()` reads the curtain's state
        // and registers its release listener, and both must happen while the
        // curtain is still committed to waiting.
        run()
        releaseIntroHold()
      }
      const fallback = window.setTimeout(start, 900)
      document.fonts?.ready.then(() => requestAnimationFrame(start)).catch(start)
      cleanups.push(() => {
        window.clearTimeout(fallback)
        if (retryTimer !== undefined) window.clearTimeout(retryTimer)
      })
    } else {
      run()
    }

    // Dynamically inserted content (filters, carousels, async sections).
    const pendingNodes = new Set<HTMLElement>()
    let mutationFrame = 0
    const flushMutations = () => {
      mutationFrame = 0
      if (disposed || !initialized) return
      pendingNodes.forEach((node) => {
        if (!node.isConnected) return
        const candidates = node.matches("[data-motion]") ? [node, ...collectTargets(node)] : collectTargets(node)
        context?.add(() => {
          candidates.forEach((candidate) => {
            if (entries.has(candidate)) return
            const owner = candidate.parentElement?.closest<HTMLElement>("[data-motion]")
            if (owner?.dataset.motion === "staggerReveal") {
              if (isBelowViewport(candidate)) registerReveal(candidate, "softReveal", false)
              return
            }
            // New on-screen UI is user-initiated; never hide it after paint.
            if (isBelowViewport(candidate)) initializeTarget(candidate, false)
          })
        })
      })
      pendingNodes.clear()
      queueRefresh()
    }
    const mutationObserver = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) pendingNodes.add(node)
        })
        record.removedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return
          entries.forEach((entry, element) => {
            if (node === element || node.contains(element)) {
              entry.trigger?.kill()
              entry.timeline.progress(1).kill()
              entries.delete(element)
            }
          })
        })
      })
      if (!mutationFrame) mutationFrame = requestAnimationFrame(flushMutations)
    })
    mutationObserver.observe(surface, { childList: true, subtree: true })

    // Layout changes (images, fonts, accordions) move trigger positions.
    const resizeObserver = new ResizeObserver(queueRefresh)
    resizeObserver.observe(surface)
    const onImageSettled = (event: Event) => {
      if (event.target instanceof HTMLImageElement) queueRefresh()
    }
    surface.addEventListener("load", onImageSettled, true)

    ScrollTrigger.addEventListener("scrollEnd", sweep)
    ScrollTrigger.addEventListener("refresh", sweep)
    window.addEventListener("load", sweep)

    return () => {
      disposed = true
      cleanups.forEach((cleanup) => cleanup())
      cancelAnimationFrame(queueFrame)
      cancelAnimationFrame(mutationFrame)
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      mutationObserver.disconnect()
      resizeObserver.disconnect()
      surface.removeEventListener("load", onImageSettled, true)
      ScrollTrigger.removeEventListener("scrollEnd", sweep)
      ScrollTrigger.removeEventListener("refresh", sweep)
      window.removeEventListener("load", sweep)
      entries.forEach((entry) => entry.trigger?.kill())
      entries.clear()
      // Reverts split text and every inline start state, leaving the DOM visible.
      context?.revert()
    }
  }, [pathname, reducedMotion])

  return <div ref={surfaceRef} className="flex flex-1 flex-col">{children}</div>
}
