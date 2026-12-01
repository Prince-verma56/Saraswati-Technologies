"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { gsap, ScrollTrigger } from "@/lib/animation/gsap"
import { motionConfig } from "@/lib/animation/motion-config"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

interface MotionSurfaceProps {
  children: React.ReactNode
}

type MotionPreset =
  | "softReveal"
  | "staggerReveal"
  | "wordReveal"
  | "mediaReveal"
  | "textLineReveal"
  | "architectureReveal"
  | "gentleParallax"
  | "contentCrossfade"

/**
 * Adds optional, one-time reveals to marked content. SSR remains the visible
 * fallback; already-visible/restored/hash targets are never hidden on setup.
 */
export function MotionSurface({ children }: MotionSurfaceProps) {
  const pathname = usePathname()
  const reducedMotion = useReducedMotion()
  const surfaceRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const surface = surfaceRef.current
    if (!surface || reducedMotion) return

    let context: gsap.Context | undefined
    let disposed = false
    let buildingContext = true
    let refreshFrame = 0
    let refreshTimer: number | undefined
    const imageListeners: Array<{
      image: HTMLImageElement
      listener: () => void
    }> = []
    const waitingTargets = new WeakSet<HTMLElement>()
    const initializedTargets = new WeakSet<HTMLElement>()

    const queueRefresh = () => {
      if (disposed) return
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        if (disposed) return
        cancelAnimationFrame(refreshFrame)
        refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh())
      }, 100)
    }

    const removeImageListener = (image: HTMLImageElement, listener: () => void) => {
      image.removeEventListener("load", listener)
      image.removeEventListener("error", listener)
      const index = imageListeners.findIndex(
        (entry) => entry.image === image && entry.listener === listener
      )
      if (index >= 0) imageListeners.splice(index, 1)
    }

    const revealLine = window.innerHeight * 0.88
    const isBelowReadingArea = (element: HTMLElement) => {
      const bounds = element.getBoundingClientRect()
      return bounds.top > revealLine && bounds.bottom > 0
    }
    const isInReadingArea = (element: HTMLElement) => {
      const bounds = element.getBoundingClientRect()
      return bounds.top >= 0 && bounds.top <= revealLine && bounds.bottom > 0
    }
    const isRevealEligible = (element: HTMLElement) =>
      isInReadingArea(element) || isBelowReadingArea(element)

    const addInContext = (callback: () => void) => {
      if (disposed) return
      if (buildingContext) callback()
      else context?.add(callback)
    }

    const animateTarget = (
      element: HTMLElement,
      preset: MotionPreset,
      delay = 0
    ) => {
      if (disposed || initializedTargets.has(element)) return
      if (!element.isConnected || !isRevealEligible(element)) return

      initializedTargets.add(element)
      const waitForScroll = isBelowReadingArea(element)

      const images = Array.from(
        element instanceof HTMLImageElement
          ? [element]
          : element.querySelectorAll<HTMLImageElement>("img")
      )
      const mediaReveal = preset === "mediaReveal" || preset === "architectureReveal"
      const pendingImages = mediaReveal
        ? images.filter((image) => !image.complete)
        : []

      if (pendingImages.length > 0) {
        initializedTargets.delete(element)
        if (waitingTargets.has(element)) return
        waitingTargets.add(element)

        const tryAfterMediaSettles = () => {
          if (disposed || pendingImages.some((image) => !image.complete)) return
          pendingImages.forEach((image) =>
            removeImageListener(image, tryAfterMediaSettles)
          )
          waitingTargets.delete(element)
          if (pendingImages.some((image) => image.naturalWidth === 0)) return
          if (!isRevealEligible(element)) return
          addInContext(() => animateTarget(element, preset, delay))
          queueRefresh()
        }

        pendingImages.forEach((image) => {
          image.addEventListener("load", tryAfterMediaSettles)
          image.addEventListener("error", tryAfterMediaSettles)
          imageListeners.push({ image, listener: tryAfterMediaSettles })
        })
        return
      }

      if (mediaReveal && images.some((image) => image.complete && image.naturalWidth === 0)) {
        return
      }

      const trigger = {
        trigger: element,
        start: motionConfig.viewport.revealStart,
        once: true,
        fastScrollEnd: true,
        invalidateOnRefresh: true,
        toggleActions: "play none none none",
      }

      if (preset === "gentleParallax") {
        if (window.matchMedia("(max-width: 767px)").matches) return
        gsap.fromTo(
          element,
          { yPercent: -1.5 },
          {
            yPercent: 1.5,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              ...trigger,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.65,
              once: false,
              fastScrollEnd: false,
            },
          }
        )
        return
      }

      if (preset === "wordReveal") {
        const words = element.querySelectorAll<HTMLElement>(".word-reveal-word")
        if (words.length === 0) return
        gsap.fromTo(
          words,
          { autoAlpha: 0.88, yPercent: 34, rotateX: -2 },
          {
            autoAlpha: 1,
            yPercent: 0,
            rotateX: 0,
            duration: motionConfig.duration.wordReveal,
            stagger: 0.035,
            delay,
            ease: motionConfig.easing.mask,
            clearProps: "opacity,visibility,transform",
            immediateRender: false,
            scrollTrigger: waitForScroll ? trigger : undefined,
          }
        )
        return
      }

      if (preset === "mediaReveal" || preset === "textLineReveal") {
        const image = images[0]
        const animatedElement = preset === "mediaReveal" && image ? image : element
        const isImage = preset === "mediaReveal" && Boolean(image)

        gsap.fromTo(
          animatedElement,
          isImage
            ? { autoAlpha: 0.82, scale: 1.035 }
            : { autoAlpha: 0.76, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: isImage
              ? motionConfig.duration.imageReveal
              : motionConfig.duration.textLineReveal,
            delay,
            ease: motionConfig.easing.mask,
            clearProps: "opacity,visibility,transform",
            immediateRender: false,
            scrollTrigger: waitForScroll ? trigger : undefined,
          }
        )
        return
      }

      const from = preset === "contentCrossfade"
        ? { autoAlpha: 0.9, y: 5 }
        : preset === "architectureReveal"
          ? { y: 8, scale: 0.995 }
          : { autoAlpha: 0.84, y: 12, scale: 0.998 }
      const duration = preset === "contentCrossfade"
        ? motionConfig.duration.contentCrossfade
        : preset === "architectureReveal"
          ? motionConfig.duration.architectureReveal
          : motionConfig.duration.softReveal

      gsap.fromTo(
        element,
        from,
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration,
          delay,
          ease: motionConfig.easing.smooth,
          clearProps: "opacity,visibility,transform",
          immediateRender: false,
          scrollTrigger: waitForScroll ? trigger : undefined,
        }
      )
    }

    const initializeTarget = (element: HTMLElement) => {
      const preset = element.dataset.motion as MotionPreset | undefined
      if (!preset) return

      if (preset === "staggerReveal") {
        const children = Array.from(element.children).filter(
          (child): child is HTMLElement => child instanceof HTMLElement
        )
        children.forEach((child, index) => {
          // Each card owns its trigger, so a tall grid never reveals rows far below the viewport early.
          animateTarget(child, "softReveal", (index % 4) * motionConfig.stagger.cards)
        })
        return
      }

      animateTarget(element, preset)
    }

    const initialize = () => {
      if (disposed || !surface.isConnected) return

      try {
        context = gsap.context(() => {
          const targets = Array.from(
            surface.querySelectorAll<HTMLElement>("[data-motion]")
          ).filter((element) => !element.parentElement?.closest("[data-motion]"))

          targets.forEach(initializeTarget)
        }, surface)
      } catch {
        context?.revert()
        surface.querySelectorAll<HTMLElement>("[data-motion]").forEach((element) => {
          element.style.removeProperty("opacity")
          element.style.removeProperty("visibility")
          element.style.removeProperty("clip-path")
          element.style.removeProperty("transform")
        })
      } finally {
        buildingContext = false
      }

      queueRefresh()
    }

    // Allow hydration and first layout to settle. Visible content is never hidden on setup.
    const firstFrame = requestAnimationFrame(() => {
      requestAnimationFrame(initialize)
    })

    surface.querySelectorAll<HTMLImageElement>("img").forEach((image) => {
      if (image.complete) return
      const listener = () => queueRefresh()
      image.addEventListener("load", listener, { once: true })
      image.addEventListener("error", listener, { once: true })
      imageListeners.push({ image, listener })
    })

    document.fonts?.ready.then(queueRefresh).catch(() => undefined)

    const resizeObserver = typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(queueRefresh)
    resizeObserver?.observe(surface)

    return () => {
      disposed = true
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(refreshFrame)
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      resizeObserver?.disconnect()
      imageListeners.forEach(({ image, listener }) => {
        image.removeEventListener("load", listener)
        image.removeEventListener("error", listener)
      })
      context?.revert()
    }
  }, [pathname, reducedMotion])

  return <div ref={surfaceRef} className="flex flex-1 flex-col">{children}</div>
}
