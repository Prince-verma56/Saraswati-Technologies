"use client"

import * as React from "react"
import useEmblaCarousel from "embla-carousel-react"
import type { EmblaOptionsType } from "embla-carousel"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { MotionPreset } from "@/lib/animation/motion-config"
import { cn } from "@/lib/utils"

interface EditorialCarouselProps {
  /** Accessible name for the carousel region. */
  label: string
  children: React.ReactNode
  /** Width rules for each slide, e.g. "basis-[84%] sm:basis-[46%] lg:basis-[31%]". */
  slideClassName?: string
  className?: string
  options?: EmblaOptionsType
  /** Visual tone of the control bar. */
  tone?: "light" | "dark"
  /** Scroll-reveal preset applied to each slide in sequence. */
  revealSlides?: MotionPreset
}

/**
 * Accessible, touch-first horizontal carousel used for browsing collections.
 *
 * - Desktop: several cards visible, arrow buttons, scroll-progress rail and counter.
 * - Mobile: one dominant card with the next one peeking, native-feeling drag, dots.
 * - Keyboard: ←/→ when the track is focused. No autoplay. Reduced motion jumps.
 */
export function EditorialCarousel({
  label,
  children,
  slideClassName = "basis-[84%] sm:basis-[46%] lg:basis-[31%]",
  className,
  options,
  tone = "light",
  revealSlides,
}: EditorialCarouselProps) {
  const prefersReducedMotion = useReducedMotion()
  const [viewportRef, api] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    skipSnaps: false,
    duration: 28,
    ...options,
  })
  const slides = React.Children.toArray(children)
  const [snapCount, setSnapCount] = React.useState(0)
  const [selected, setSelected] = React.useState(0)
  const [canPrev, setCanPrev] = React.useState(false)
  const [canNext, setCanNext] = React.useState(true)
  const progressRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    if (!api) return

    const syncSelection = () => {
      setSnapCount(api.scrollSnapList().length)
      setSelected(api.selectedScrollSnap())
      setCanPrev(api.canScrollPrev())
      setCanNext(api.canScrollNext())
    }
    // Progress is written straight to the DOM to avoid a React render per frame.
    const syncProgress = () => {
      const bar = progressRef.current
      if (!bar) return
      const progress = Math.max(0, Math.min(1, api.scrollProgress()))
      const visibleRatio = Math.min(1, api.slidesInView().length / Math.max(1, api.slideNodes().length))
      bar.style.width = `${Math.max(visibleRatio, 0.12) * 100}%`
      bar.style.transform = `translateX(${progress * (1 / Math.max(visibleRatio, 0.12) - 1) * 100}%)`
    }

    syncSelection()
    syncProgress()
    api.on("select", syncSelection).on("reInit", syncSelection)
    api.on("scroll", syncProgress).on("reInit", syncProgress).on("slidesInView", syncProgress)
    return () => {
      api.off("select", syncSelection).off("reInit", syncSelection)
      api.off("scroll", syncProgress).off("reInit", syncProgress).off("slidesInView", syncProgress)
    }
  }, [api])

  const scrollPrev = React.useCallback(() => api?.scrollPrev(prefersReducedMotion), [api, prefersReducedMotion])
  const scrollNext = React.useCallback(() => api?.scrollNext(prefersReducedMotion), [api, prefersReducedMotion])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      scrollPrev()
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      scrollNext()
    }
  }

  const dark = tone === "dark"
  const showControls = snapCount > 1

  return (
    <div className={cn("relative", className)} role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={viewportRef}
        className="carousel-viewport"
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-label={`${label}: use left and right arrow keys to browse`}
      >
        <div
          className="-ml-4 flex touch-pan-y sm:-ml-5"
          data-motion={revealSlides ? "staggerReveal" : undefined}
          data-motion-children={revealSlides}
        >
          {slides.map((slide, index) => (
            <div
              key={index}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              className={cn("min-w-0 shrink-0 grow-0 pl-4 sm:pl-5", slideClassName)}
            >
              {slide}
            </div>
          ))}
        </div>
      </div>

      {showControls && (
        <div data-motion="softReveal" data-motion-delay="0.3" className="mt-7 flex items-center gap-5 sm:mt-9">
          {/* Mobile: dots. Desktop: progress rail. */}
          <div className="flex items-center gap-1.5 sm:hidden" aria-hidden="true">
            {Array.from({ length: snapCount }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 rounded-full transition-[width,background-color] duration-500",
                  index === selected
                    ? cn("w-6", dark ? "bg-white" : "bg-primary")
                    : cn("w-1.5", dark ? "bg-white/30" : "bg-ink/15")
                )}
              />
            ))}
          </div>
          <div
            className={cn("relative hidden h-[3px] flex-1 overflow-hidden rounded-full sm:block", dark ? "bg-white/15" : "bg-ink/[0.08]")}
            aria-hidden="true"
          >
            <span
              ref={progressRef}
              className={cn(
                "absolute inset-y-0 left-0 rounded-full",
                dark ? "bg-white" : "bg-gradient-to-r from-primary to-brand-violet"
              )}
            />
          </div>

          <p className={cn("ml-auto font-mono text-xs tabular-nums sm:ml-0", dark ? "text-white/70" : "text-muted-foreground")} aria-live="polite">
            <span className={dark ? "text-white" : "text-ink"}>{String(selected + 1).padStart(2, "0")}</span>
            <span className="mx-1.5">/</span>
            {String(snapCount).padStart(2, "0")}
          </p>

          <div className="flex items-center gap-2">
            {[
              { onClick: scrollPrev, disabled: !canPrev, label: "Previous", Icon: ArrowLeft },
              { onClick: scrollNext, disabled: !canNext, label: "Next", Icon: ArrowRight },
            ].map(({ onClick, disabled, label: buttonLabel, Icon }) => (
              <button
                key={buttonLabel}
                type="button"
                onClick={onClick}
                disabled={disabled}
                aria-label={`${buttonLabel} slide`}
                className={cn(
                  "group/arrow flex size-11 items-center justify-center rounded-full border transition-[background-color,border-color,color,opacity,transform] duration-300 active:scale-95 disabled:pointer-events-none disabled:opacity-35",
                  dark
                    ? "border-white/25 text-white hover:border-white hover:bg-white hover:text-brand-night"
                    : "border-ink/12 bg-white text-ink shadow-[0_6px_16px_-10px_rgba(16,43,117,0.4)] hover:border-primary hover:bg-primary hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "size-4 transition-transform duration-300",
                    buttonLabel === "Next" ? "group-hover/arrow:translate-x-0.5" : "group-hover/arrow:-translate-x-0.5"
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
