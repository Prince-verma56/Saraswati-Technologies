"use client"

import * as React from "react"
import Lenis from "lenis"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

interface SmoothScrollProviderProps {
  children: React.ReactNode
  enabled?: boolean
}

/**
 * Global smooth-scroll and animation synchronization provider.
 * Integrates Lenis with GSAP ScrollTrigger ticker without competing animation loops.
 * Respects `prefers-reduced-motion` and disables smooth scrolling automatically if detected.
 */
export function SmoothScrollProvider({
  children,
  enabled = true,
}: SmoothScrollProviderProps) {
  const prefersReducedMotion = useReducedMotion()

  React.useEffect(() => {
    // If reduced motion is requested or smooth scroll is disabled, do not instantiate Lenis
    if (!enabled || prefersReducedMotion) {
      return
    }

    if (typeof window === "undefined") {
      return
    }

    // Register GSAP ScrollTrigger plugin
    gsap.registerPlugin(ScrollTrigger)

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      touchMultiplier: 1.5,
    })

    // Synchronize Lenis scroll events with GSAP ScrollTrigger
    lenis.on("scroll", ScrollTrigger.update)

    // Add Lenis update to GSAP ticker so they share a single requestAnimationFrame loop
    const tickerCallback = (time: number) => {
      lenis.raf(time * 1000)
    }

    gsap.ticker.add(tickerCallback)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(tickerCallback)
      lenis.destroy()
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill())
    }
  }, [enabled, prefersReducedMotion])

  return <>{children}</>
}
