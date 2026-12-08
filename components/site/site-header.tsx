"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Container } from "@/components/layout/container"
import { SiteBrand } from "./site-brand"
import { DesktopNavigation } from "./desktop-navigation"
import { SiteActions } from "./site-actions"
import { MobileNavigation } from "./mobile-navigation"
import { cn } from "@/lib/utils"

const announcementItems = [
  "Trusted SAP Silver Partner",
  "SAP Implementation",
  "Managed SAP Hosting",
  "SAP S/4HANA & HANA",
  "Application Management Services",
  "Enterprise Security",
  "24/7 Global Support",
]

/**
 * Announcement strip: a compact navy ticker above the navigation. It belongs to
 * the same fixed stack as the header, so the two can never overlap; once the
 * page is scrolled the whole stack slides up by exactly the strip's height and
 * the strip leaves the screen while the navigation settles flush at the top.
 */
function AnnouncementTicker() {
  return (
    <div
      className="hero-announcement h-7 overflow-hidden bg-[#07152f] text-white sm:h-8"
      role="region"
      aria-label="Saraswati Technologies services"
    >
      <span className="sr-only">
        Trusted SAP Silver Partner. SAP Implementation. Managed SAP Hosting. SAP S/4HANA and HANA. Application Management Services. Enterprise Security. 24/7 Global Support.
      </span>
      <div className="hero-announcement-track flex h-full w-max items-center" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex h-full shrink-0 items-center">
            {announcementItems.map((item, index) => (
              <span
                key={`${copy}-${item}`}
                className="inline-flex h-full items-center gap-2 px-4 text-[11px] font-semibold leading-none tracking-[0.01em] sm:px-6 sm:text-[12px]"
              >
                <span className="size-1 rounded-full bg-[#4b91ff] sm:size-1.5" />
                {item}
                {index < announcementItems.length - 1 && <span className="ml-3.5 h-3 w-px bg-white/20 sm:ml-5" />}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Below this the page counts as "at the top": the strip stays, the bar is bare. */
const TOP_THRESHOLD = 24
/** Scroll that must accumulate in one direction before the state flips (anti-flicker). */
const DIRECTION_THRESHOLD = 10

type HeaderState = "top" | "down" | "up"

/**
 * Direction-aware scroll state, read from the window on an animation frame.
 *
 * Lenis drives native scroll, so `scrollY` is the single source of truth here
 * and no second smooth-scroll instance is involved. Small jitters are ignored:
 * the direction only flips once the reader has actually moved
 * `DIRECTION_THRESHOLD` pixels the other way, so the bar never flickers between
 * states on a trackpad.
 */
function useHeaderState(): HeaderState {
  const [state, setState] = React.useState<HeaderState>("top")

  React.useEffect(() => {
    let lastY = window.scrollY
    let anchorY = window.scrollY
    let direction: "down" | "up" = "down"
    let frame = 0

    const read = () => {
      frame = 0
      const y = window.scrollY

      if (y <= TOP_THRESHOLD) {
        lastY = y
        anchorY = y
        setState("top")
        return
      }

      const movingDown = y > lastY
      if (movingDown !== (direction === "down")) {
        // Direction changed: start measuring from here.
        anchorY = lastY
        direction = movingDown ? "down" : "up"
      }
      lastY = y

      if (Math.abs(y - anchorY) >= DIRECTION_THRESHOLD) {
        setState(direction === "down" ? "down" : "up")
      }
    }

    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(read)
    }

    read()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (frame !== 0) window.cancelAnimationFrame(frame)
    }
  }, [])

  return state
}

/**
 * Global site header.
 *
 * One stable geometry at every scroll position: the bar never changes width and
 * the header is never scaled. What changes is its material — at the top it is
 * transparent over the hero (with the decorative capsule behind the navigation
 * on wide screens); scrolled, it gains an opaque blurred surface, a hairline
 * border and a little shadow depth, and loses a few pixels of height.
 *
 * Scrolling back up restores the taller, softer, more prominent surface and
 * settles the bar down by a couple of pixels, so the navigation reads as
 * deliberately returning rather than snapping. Reduced motion keeps every state
 * but removes the transitions.
 */
export function SiteHeader() {
  const pathname = usePathname()
  const isHome = pathname === "/"
  const state = useHeaderState()
  const atTop = state === "top"
  const compact = state === "down"

  return (
    <>
      {/* Ticker and bar travel together, so they can never overlap. */}
      <div
        data-header-stack
        data-state={state}
        className={cn(
          "fixed inset-x-0 top-0 z-50",
          "motion-safe:transition-transform motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]",
          // Scrolled: the strip slides out of view and the bar sits flush at the top.
          isHome && !atTop && "-translate-y-7 sm:-translate-y-8"
        )}
      >
        {isHome && <AnnouncementTicker />}

        <header
          id="site-header"
          data-floating={atTop ? "true" : "false"}
          data-state={state}
          className={cn(
            "relative w-full",
            "motion-safe:transition-[background-color,border-color,box-shadow,transform] motion-safe:duration-300 motion-safe:ease-out",
            atTop
              ? "border-b border-transparent bg-transparent shadow-none"
              : compact
                ? "border-b border-border/70 bg-background/92 shadow-[0_6px_24px_-18px_rgba(16,43,117,0.45)] backdrop-blur-md"
                : // Returning upward: a more present surface and a 2px settle downward.
                  "translate-y-0.5 border-b border-border/60 bg-background/97 shadow-[0_14px_36px_-22px_rgba(16,43,117,0.5)] backdrop-blur-xl"
          )}
        >
          <Container
            fluid
            className={cn(
              // Gutters narrow through the laptop band so the logo, the
              // navigation and the action cluster all fit on one line before
              // any of them has to shrink.
              "site-header-bar mx-auto flex max-w-[1680px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-8 md:px-10 lg:px-10 xl:px-8 min-[1441px]:px-14 min-[1600px]:px-20",
              "motion-safe:transition-[height] motion-safe:duration-300 motion-safe:ease-out",
              // Height is the only dimension that moves, and only a little.
              compact ? "h-14 sm:h-16" : "h-16 sm:h-18"
            )}
          >
            {/* Left: Brand Identity */}
            <div className="flex shrink-0 items-center">
              <SiteBrand />
            </div>

            {/* Center: Desktop Navigation (xl+ only). `min-w-0` lets this
                column absorb the squeeze instead of the CTA beside it. */}
            <div className="hidden min-w-0 flex-1 items-center justify-center xl:flex">
              <DesktopNavigation />
            </div>

            {/* Right: Actions & Mobile Drawer Trigger. Never shrinks: the
                quote CTA is the one element that must stay whole. */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <SiteActions />
              <MobileNavigation />
            </div>
          </Container>
        </header>
      </div>

      {/* Spacer for non-homepage routes so page content is never hidden behind the fixed header */}
      {!isHome && <div className="h-16 shrink-0 pointer-events-none sm:h-18" aria-hidden="true" />}
    </>
  )
}
