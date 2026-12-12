"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowUpRight,
  Cloud,
  DatabaseBackup,
  Gauge,
  MonitorSmartphone,
  Play,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/animation/gsap"
import { announceHeroReady, getSiteIntroState, SITE_INTRO_REVEAL_EVENT } from "@/components/site/site-intro"
import { HERO_DOCK_EVENT, HOME_FRAME_CLASS } from "@/components/home/home-frame"
import { cn } from "@/lib/utils"

/** The single, permanent hero render (1752 × 897). It never changes after load. */
const HERO_IMAGE_SRC = "/images/hero/HeroFinalImg.png"

/** Explicit lines: the copy column is narrow, so breaks are designed, not left to chance. */
const HEADLINE_LINES = [
  { text: "Run Your", accent: false },
  { text: "SAP Business", accent: false },
  { text: "Smarter, Faster,", accent: true },
  { text: "Anywhere.", accent: false },
] as const

interface ServiceCallout {
  title: string
  lines: readonly [string, string]
  href: string
  icon: LucideIcon
  /**
   * Position on the arc, in degrees measured anticlockwise from the right of
   * the ellipse: 0° is the right shoulder, 90° the apex, 180° the left
   * shoulder. The position is derived from it by `arcAnchor`, so the spacing
   * is a property of the arc rather than five coordinates to keep in step.
   */
  angle: number
  /** Entrance offset (px): each label settles in from its own side of the arc. */
  from: { x: number; y: number }
}

/**
 * The labels sit on the luminous arc that sweeps over the building.
 *
 * The ellipse below is measured from the artwork itself, not estimated: in
 * `HeroFinalImg.png` (1752 × 897) the arc's apex is at (1080, 148) and it
 * passes through (700, 255) and (560, 430) on the left and (1566, 360) on the
 * right. Fitting an ellipse to those gives centre (1080, 505) with radii 532
 * and 357 — the percentages here — and that fit reproduces every sampled
 * point to within about four pixels.
 *
 * `INSET` pulls the labels a little inside the band so they sit on its inner
 * edge rather than straddling the light itself, which keeps the painted arc
 * readable behind them and the apex clear of the header on short screens.
 *
 * Because the art board always keeps the render's native aspect ratio
 * (`md:aspect-[1752/897]`, `object-center`), these percentages stay locked to
 * the painted arc at every width — the ring scales with the picture instead of
 * needing a breakpoint of its own.
 */
const ARC = { cx: 61.64, cy: 56.3, rx: 30.36, ry: 39.8 } as const
const INSET = 0.94

/**
 * Where a label's CENTRE sits, in percent of the art board.
 *
 * `angle` is measured anticlockwise from the right of the ellipse: 0° is the
 * right shoulder, 90° the apex, 180° the left shoulder.
 */
function arcAnchor(angle: number): { left: string; top: string } {
  const radians = (angle * Math.PI) / 180
  return {
    left: `${(ARC.cx + ARC.rx * INSET * Math.cos(radians)).toFixed(2)}%`,
    top: `${(ARC.cy - ARC.ry * INSET * Math.sin(radians)).toFixed(2)}%`,
  }
}

/**
 * Five labels, 32.5° apart between the arc's shoulders, with Managed SAP
 * Hosting on the apex — the flagship service centred over the building, two
 * descending each side. Even angular spacing is what makes the ring read as
 * deliberate; the coordinates it replaced were picked one at a time, which
 * left a wide gap on the upper right and crowded the pair on the left.
 */
const SERVICE_CALLOUTS: readonly ServiceCallout[] = [
  {
    title: "Enterprise Security",
    lines: ["Enterprise", "Security"],
    href: "/solutions#security-compliance",
    icon: ShieldCheck,
    // Left shoulder of the arc, over the low wing.
    angle: 155,
    from: { x: -30, y: 14 },
  },
  {
    title: "Remote Access",
    lines: ["Remote", "Access"],
    href: "/solutions#remote-server-access",
    icon: MonitorSmartphone,
    // Rising on the left, beside the glass tower.
    angle: 122.5,
    from: { x: -20, y: -24 },
  },
  {
    title: "Managed SAP Hosting",
    lines: ["Managed", "SAP Hosting"],
    href: "/solutions#cloud-hosting",
    icon: Cloud,
    // The apex, centred over the building under the light arc.
    angle: 90,
    from: { x: 0, y: -32 },
  },
  {
    title: "Backup & Recovery",
    lines: ["Backup &", "Recovery"],
    href: "/solutions#backup-dr",
    icon: DatabaseBackup,
    // Falling on the right, beyond the roof tip.
    angle: 57.5,
    from: { x: 22, y: -22 },
  },
  {
    title: "System Monitoring",
    lines: ["System", "Monitoring"],
    href: "/services#monitoring-telemetry",
    icon: Gauge,
    // Right shoulder, over the water. Clear of the SAP mark.
    angle: 25,
    from: { x: 28, y: 16 },
  },
]

const ICON_GRADIENT_ID = "hero-callout-icon-gradient"

/** One shared blue→cyan stroke gradient for the callout icons. */
function CalloutIconGradient() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="pointer-events-none absolute">
      <defs>
        {/* userSpaceOnUse: straight icon strokes have zero-width bounding boxes. */}
        <linearGradient id={ICON_GRADIENT_ID} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1857f0" />
          <stop offset="1" stopColor="#15ade3" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function CalloutLabel({ callout, compact = false }: { callout: ServiceCallout; compact?: boolean }) {
  const Icon = callout.icon
  return (
    <Link
      href={callout.href}
      aria-label={callout.title}
      data-callout-card
      className={cn(
        "hero-callout group/callout pointer-events-auto flex items-center rounded-2xl outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        // Deliberately small: five of them ring one building, so each has to
        // read as a marker on the arc rather than a card competing with it.
        compact ? "gap-2 rounded-xl px-2.5 py-2" : "gap-2 rounded-xl py-1.5 pl-2 pr-2.5 xl:gap-2.5 xl:py-2 xl:pl-2.5 xl:pr-3 2xl:pr-3.5"
      )}
    >
      <Icon
        aria-hidden="true"
        color={`url(#${ICON_GRADIENT_ID})`}
        strokeWidth={1.75}
        className={cn("hero-callout-icon shrink-0", compact ? "size-[18px]" : "size-[18px] xl:size-5 2xl:size-[22px]")}
      />
      <span
        aria-hidden="true"
        className={cn(
          "font-semibold leading-[1.2] tracking-[-0.005em] text-ink",
          compact ? "text-[11.5px]" : "text-[10.75px] xl:text-[11.75px] 2xl:text-[12.75px]"
        )}
      >
        {callout.lines[0]}
        <br />
        {callout.lines[1]}
      </span>
    </Link>
  )
}

/**
 * Homepage hero: one architectural render as a permanent, full-width backdrop.
 *
 * Composition: on lg+ the art board is anchored bottom-right and feathered into a
 * matching sky on its left/top edges, which moves the building right of centre
 * and leaves the left third for the copy. Below lg the copy stacks first and the
 * render follows, enlarged and centred on the building. Service labels float
 * around the architecture (md+) or form a 2×2 group over the water (mobile).
 *
 * Motion (only under the first-load curtain, never with reduced motion): soft
 * radial mask bloom from the building + scale settle, badge wipe, headline
 * lines, gradient sheen, paragraph, CTAs, the four labels, and — as the closing
 * chapter — the featured showcase below: curved panel, platforms dock (cued via
 * HERO_DOCK_EVENT), eyebrow, heading lines, description, cards. When the showcase
 * starts below the fold (mobile/tablet) that chapter plays on scroll instead.
 * Afterwards the labels float very gently while the hero is on screen. Server HTML
 * is the complete final state, so a failed or skipped animation still shows all.
 */
/** Managed hero copy (Page Content › Home › Hero). Omitted fields use the built-in copy. */
export interface HomeHeroContent {
  badge: string
  headline: readonly { text: string; accent: boolean }[]
  description: string
  primaryCtaLabel: string
  primaryCtaHref: string
  secondaryCtaLabel: string
  secondaryCtaHref: string
}

/**
 * Keeps the ring of labels clear of the fixed header.
 *
 * The art board is anchored to the bottom of the hero and its height follows
 * its width, so on a wide screen the board — and with it the crown of the
 * painted arc — extends above the top of the viewport. A label sitting on that
 * crown then disappears behind the header, which is exactly what happened to
 * "Managed SAP Hosting" at 1920 and at browser zoom.
 *
 * Rather than clamp each label (which flattens the top of the ring into a
 * straight line) the whole ring is translated down by one shared offset, and
 * only by as much as the crown actually needs. The curve keeps its shape and
 * its even spacing; it simply rides a little lower on the arc. When the crown
 * already clears the header the offset is zero and nothing moves.
 */
function useArcClearance(containerRef: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const section = containerRef.current
    if (!section) return
    const board = section.querySelector<HTMLElement>("[data-hero-art]")
    const ring = section.querySelector<HTMLElement>("[data-callout-ring]")
    // The announcement ticker and the bar travel together in one fixed stack,
    // so the bar's own height is not what a label has to clear — the stack's
    // bottom edge is.
    const headerStack = document.querySelector<HTMLElement>("[data-header-stack]")
    if (!board || !ring) return

    /**
     * Clearance under the header. It covers the ±5 px idle drift and leaves
     * visible air besides, so the crown reads as sitting below the bar rather
     * than just missing it — including in a window with a bookmarks bar,
     * where the viewport is shorter and the board rides higher.
     */
    const GAP = 30

    const measure = () => {
      const card = ring.querySelector<HTMLElement>("[data-callout-card]")
      const shells = Array.from(ring.querySelectorAll<HTMLElement>("[data-callout]"))
      if (shells.length === 0 || !card) return

      // The shells are measured rather than derived from the board: a depth
      // layer between the two carries its own scroll parallax, so the board's
      // box does not predict where a label actually lands. The shift itself
      // lives on an inner element, so it never feeds back into this reading.
      const highest = Math.min(...shells.map((shell) => shell.getBoundingClientRect().top))
      if (!Number.isFinite(highest)) return

      const crownTop = highest - card.offsetHeight / 2
      const safeTop = (headerStack?.getBoundingClientRect().bottom ?? 0) + GAP
      ring.style.setProperty("--arc-shift", `${Math.max(0, Math.round(safeTop - crownTop))}px`)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    if (headerStack) observer.observe(headerStack)
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [containerRef])
}

export function HomeHero({ content }: { content?: HomeHeroContent } = {}) {
  const headlineLines = content?.headline?.length ? content.headline : HEADLINE_LINES
  const containerRef = React.useRef<HTMLElement>(null)
  const prefersReducedMotion = useReducedMotion()
  useArcClearance(containerRef)

  useGSAP(
    () => {
      const section = containerRef.current
      if (!section) return

      if (prefersReducedMotion) {
        announceHeroReady()
        return
      }

      const q = <T extends Element = HTMLElement>(selector: string) => Array.from(section.querySelectorAll<T>(selector))
      const reveal = section.querySelector<HTMLElement>("[data-hero-reveal]")
      const background = section.querySelector<HTMLElement>("[data-hero-bg]")
      const depth = section.querySelector<HTMLElement>("[data-hero-depth]")
      const badge = section.querySelector<HTMLElement>("[data-hero-badge]")
      const lines = q("[data-hero-line]")
      const accentLine = section.querySelector<HTMLElement>("[data-hero-accent]")
      const paragraph = section.querySelector<HTMLElement>("[data-hero-paragraph]")
      const ctas = q("[data-hero-cta]")
      const calloutShells = q("[data-callout]")
      const calloutFloats = q("[data-callout-float]")
      const callouts = q("[data-callout] [data-callout-card]")
      const chips = q("[data-hero-chip]")
      const header = Array.from(document.querySelectorAll<HTMLElement>("#site-header > div > div"))

      // Featured showcase (sibling section) — the closing chapter of the entrance.
      const showcase = document.querySelector<HTMLElement>("[data-showcase]")
      const inShowcase = (selector: string) => (showcase ? Array.from(showcase.querySelectorAll<HTMLElement>(selector)) : [])
      const showcaseCurve = inShowcase("[data-showcase-curve]")
      const showcaseHeading = showcase?.querySelector<HTMLElement>("[data-showcase-heading]") ?? null
      const showcaseText = inShowcase("[data-showcase-text]")
      const showcaseCards = inShowcase("[data-showcase-card]")
      let headingSplit: ReturnType<typeof SplitText.create> | undefined
      let showcaseTrigger: ScrollTrigger | undefined

      const prepareShowcase = () => {
        if (!showcase) return false
        headingSplit = showcaseHeading
          ? SplitText.create(showcaseHeading, { type: "lines", mask: "lines", aria: "auto" })
          : undefined
        // The panel itself stays visible (it covers the hero's lower edge, so no empty
        // band ever shows); it only settles up a little as its content arrives.
        gsap.set(showcaseCurve, { y: 36 })
        gsap.set(showcaseText, { autoAlpha: 0, y: 16 })
        gsap.set(headingSplit?.lines ?? [], { yPercent: 115 })
        gsap.set(showcaseCards, { autoAlpha: 0, y: 44, scale: 0.96, transformOrigin: "50% 100%" })
        return true
      }

      /** Panel settles → dock cue → eyebrow → heading lines → description → cards. */
      const buildShowcaseChapter = () => {
        const chapter = gsap.timeline({ defaults: { ease: "expo.out" } })
        chapter
          .to(showcaseCurve, { y: 0, duration: 0.75, clearProps: "transform" }, 0)
          .call(() => { window.dispatchEvent(new Event(HERO_DOCK_EVENT)) }, [], 0.2)
          .to(showcaseText, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.18, ease: "power3.out", clearProps: "transform,opacity,visibility" }, 0.26)
          .to(headingSplit?.lines ?? [], {
            yPercent: 0,
            duration: 0.95,
            stagger: 0.08,
            onComplete: () => {
              headingSplit?.revert()
              headingSplit = undefined
            },
          }, 0.3)
          .to(showcaseCards, { autoAlpha: 1, y: 0, scale: 1, duration: 1, stagger: 0.08, clearProps: "transform,opacity,visibility" }, 0.38)
        return chapter
      }

      // Only visible elements take part (labels are md+, chips are mobile).
      const visible = (elements: HTMLElement[]) => elements.filter((element) => element.offsetParent !== null)

      const introState = getSiteIntroState()
      const playEntrance = introState !== "none"
      let entrance: gsap.core.Timeline | undefined
      let floats: gsap.core.Tween[] = []

      const startFloats = () => {
        // Very restrained idle drift (±4–5 px, 4–6 s) on md+ labels only.
        floats = visible(calloutFloats).map((element, index) =>
          gsap.to(element, {
            y: index % 2 === 0 ? -5 : 4,
            duration: 4.2 + index * 0.55,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          })
        )
      }

      const restore = () => {
        entrance?.kill()
        showcaseTrigger?.kill()
        headingSplit?.revert()
        headingSplit = undefined
        gsap.set(
          [reveal, background, badge, ...lines, accentLine, paragraph, ...ctas, ...callouts, ...chips, ...header, ...showcaseCurve, ...showcaseText, ...showcaseCards].filter(Boolean),
          { clearProps: "all" }
        )
        reveal?.removeAttribute("data-revealing")
      }

      try {
        if (playEntrance) {
          const visibleCallouts = visible(callouts)
          const visibleChips = visible(chips)

          // Start states — painted only beneath the preloader curtain, so no flash.
          if (reveal) {
            reveal.setAttribute("data-revealing", "")
            gsap.set(reveal, { "--hero-reveal": "0%" })
          }
          gsap.set(background, { scale: 1.08, transformOrigin: "62% 60%" })
          gsap.set(header, { autoAlpha: 0, y: -18 })
          gsap.set(badge, { clipPath: "inset(0% 100% 0% 0% round 999px)" })
          gsap.set(lines, { yPercent: 112 })
          gsap.set(paragraph, { autoAlpha: 0, y: 18 })
          gsap.set(ctas, { autoAlpha: 0, y: 20 })
          visibleCallouts.forEach((card) => {
            const index = callouts.indexOf(card)
            const from = SERVICE_CALLOUTS[index]?.from ?? { x: 0, y: 20 }
            gsap.set(card, { autoAlpha: 0, x: from.x, y: from.y, scale: 0.92 })
          })
          gsap.set(visibleChips, { autoAlpha: 0, y: 16 })

          entrance = gsap.timeline({ paused: true, defaults: { ease: "expo.out" }, onComplete: startFloats })
          entrance
            // 1–2. The render blooms outward from the building and settles to its natural size.
            .to(reveal, {
              "--hero-reveal": "135%",
              duration: 1.7,
              ease: "power2.inOut",
              onComplete: () => reveal?.removeAttribute("data-revealing"),
            }, 0)
            .to(background, { scale: 1, duration: 2.3, ease: "power3.out" }, 0)
            .to(header, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08, clearProps: "transform,opacity,visibility" }, 0.1)
            // 3. Partner badge wipes open.
            .to(badge, { clipPath: "inset(0% 0% 0% 0% round 999px)", duration: 0.85, ease: "power4.inOut", clearProps: "clipPath" }, 0.2)
            // 4. Headline rises line by line out of its masks.
            .to(lines, { yPercent: 0, duration: 1.05, stagger: 0.09, clearProps: "transform" }, 0.3)
            // 5. A single light sheen crosses the gradient phrase.
            .to(accentLine, { "--hero-sheen": "220%", duration: 1.35, ease: "power2.inOut" }, 0.78)
            // 6–7. Supporting paragraph, then the CTAs.
            .to(paragraph, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", clearProps: "transform" }, 0.62)
            .to(ctas, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.08, ease: "power3.out", clearProps: "transform" }, 0.76)
            // 8. Service labels arrive from their own sides in a controlled stagger.
            .to(visibleCallouts, { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 1.15, stagger: 0.12, clearProps: "transform" }, 0.95)
            .to(visibleChips, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.07, ease: "power3.out", clearProps: "transform" }, 0.95)
        }

        // 9. The featured showcase closes the sequence: in the same timeline when it is
        // on screen at load, otherwise as a scroll-triggered chapter (mobile/tablet, or
        // client navigations where it starts below the fold).
        const showcaseOnScreen = showcase ? showcase.getBoundingClientRect().top < window.innerHeight : false
        if (entrance && showcaseOnScreen) {
          if (prepareShowcase()) entrance.add(buildShowcaseChapter(), 0.75)
        } else if (!showcaseOnScreen && prepareShowcase() && showcase) {
          showcaseTrigger = ScrollTrigger.create({
            trigger: showcase,
            start: "top 88%",
            once: true,
            onEnter: () => {
              buildShowcaseChapter()
            },
          })
        }
      } catch {
        restore()
        entrance = undefined
      }

      const start = () => {
        if (entrance) entrance.play(0)
        else startFloats()
      }
      if (entrance && introState === "waiting") {
        window.addEventListener(SITE_INTRO_REVEAL_EVENT, start, { once: true })
      } else {
        start()
      }
      // Start states are in place: the curtain may now lift.
      announceHeroReady()

      // Floats rest while the hero is off screen.
      const visibility = ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => floats.forEach((tween) => (self.isActive ? tween.resume() : tween.pause())),
      })

      // Subtle scroll depth on desktop: the render sinks slowly, labels lift slightly.
      const media = gsap.matchMedia()
      media.add("(min-width: 1024px)", () => {
        const trigger = { trigger: section, start: "top top", end: "bottom top", scrub: 0.6 }
        if (depth) gsap.to(depth, { y: 64, ease: "none", scrollTrigger: trigger })
        gsap.to(visible(calloutShells), { y: -26, ease: "none", scrollTrigger: { ...trigger } })
      })

      return () => {
        window.removeEventListener(SITE_INTRO_REVEAL_EVENT, start)
        showcaseTrigger?.kill()
        headingSplit?.revert()
        visibility.kill()
        media.revert()
        entrance?.kill()
        floats.forEach((tween) => tween.kill())
        reveal?.removeAttribute("data-revealing")
      }
    },
    // revertOnUpdate: when reduced motion is detected after hydration, undo the first
    // pass (floats, parallax, any start states) instead of leaving it running.
    { scope: containerRef, dependencies: [prefersReducedMotion], revertOnUpdate: true }
  )

  return (
    <section
      id="hero-frame"
      ref={containerRef}
      data-analytics-section="home.hero"
      data-analytics-label="Hero"
      aria-labelledby="hero-heading"
      className={cn(
        "hero-sky relative isolate flex w-full flex-col overflow-hidden",
        // Bottom padding leaves room for the platforms dock that floats on the boundary.
        // Mobile starts with the visual (its feathered sky sits under the header).
        "pb-[calc(var(--featured-overlap)+3.25rem)] pt-[5.25rem] sm:pt-[6.25rem] md:pt-[8.25rem]",
        // Desktop: fills whatever the first frame leaves after the featured showcase.
        "lg:flex-[1_0_auto] lg:justify-center lg:pb-[calc(var(--featured-overlap)+2.75rem)] lg:pt-[7.5rem] xl:pb-[calc(var(--featured-overlap)+1rem)]"
      )}
    >
      <CalloutIconGradient />

      {/* Soft top haze keeps the transparent header legible over the sky. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-36 bg-gradient-to-b from-[#f4f7ff]/85 to-transparent" />

      {/* ── Copy ──────────────────────────────────────────────────────────── */}
      <div className={cn(HOME_FRAME_CLASS, "pointer-events-none relative z-10 order-3 mt-6 md:order-none md:mt-0")}>
        <div className="pointer-events-auto w-full lg:w-fit">
          <div
            data-hero-badge
            className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 py-1.5 pl-2.5 pr-3.5 shadow-[0_8px_24px_-14px_rgba(16,43,117,0.4)] backdrop-blur-xl"
          >
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{content?.badge ?? "SAP Silver Partner"}</span>
          </div>

          <h1
            id="hero-heading"
            className={cn(
              "hero-heading-shadow mt-5 font-extrabold leading-[1.03] tracking-[-0.045em] text-ink lg:mt-[clamp(0.625rem,1.6svh,1.5rem)]",
              // Desktop sizing follows width *and* height so the first frame always fits.
              "text-[clamp(2.125rem,1.2rem+3.6vw,3.5rem)] lg:text-[clamp(2.125rem,min(3.6vw,5.5svh),4.25rem)]"
            )}
          >
            {headlineLines.map((line, index) => (
              <React.Fragment key={`${index}-${line.text}`}>
                {index > 0 && " "}
                <span className="hero-line-mask">
                  <span
                    data-hero-line
                    data-hero-accent={line.accent ? "" : undefined}
                    className={cn("hero-line", line.accent && "hero-gradient-text")}
                  >
                    {line.text}
                  </span>
                </span>
              </React.Fragment>
            ))}
          </h1>

          <p
            data-hero-paragraph
            className={cn(
              "hero-copy-shadow mt-4 max-w-[34rem] text-[15px] leading-[1.6] text-body sm:mt-5 sm:text-[clamp(1rem,0.94rem+0.25vw,1.15rem)]",
              "lg:mt-[clamp(0.625rem,1.4svh,1.25rem)] lg:max-w-[20rem] lg:text-[clamp(0.95rem,min(0.85rem+0.3vw,2.25svh),1.125rem)] xl:max-w-[24rem] 2xl:max-w-[26rem]"
            )}
          >
            {content?.description ?? "Enterprise-grade SAP hosting, managed services and remote access — built for performance, security and scale."}
          </p>

          <div className="mt-6 grid w-full grid-cols-2 gap-2 sm:mt-7 sm:flex sm:w-auto sm:flex-row sm:items-center sm:gap-3 lg:mt-[clamp(0.875rem,2.1svh,2rem)]">
            <div data-hero-cta data-analytics-id="home.hero-primary-cta" data-analytics-label="Hero primary CTA" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="hero-cta-primary group/cta h-12 w-full gap-2 rounded-full px-3 text-[13.5px] font-bold text-white sm:h-[3.25rem] sm:w-auto sm:gap-2.5 sm:px-7 sm:text-[15px] lg:h-12 2xl:h-[3.25rem]"
                render={<Link href={content?.primaryCtaHref ?? "/solutions"} />}
              >
                <span>{content?.primaryCtaLabel ?? "Explore Solutions"}</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5" />
              </Button>
            </div>
            <div data-hero-cta data-analytics-id="home.hero-secondary-cta" data-analytics-label="Hero secondary CTA" className="w-full sm:w-auto">
              <Button
                variant="outline"
                size="lg"
                className="hero-cta-secondary group/watch h-12 w-full gap-2 rounded-full border border-white/90 bg-white/75 pl-1.5 pr-3 text-[13.5px] font-semibold text-ink backdrop-blur-xl hover:bg-white hover:text-deep-blue sm:h-[3.25rem] sm:w-auto sm:gap-3 sm:pl-2 sm:pr-6 sm:text-[15px] lg:h-12 2xl:h-[3.25rem]"
                render={<Link href={content?.secondaryCtaHref ?? "/about"} />}
              >
                <span className="hero-play flex size-8 shrink-0 items-center justify-center rounded-full text-white sm:size-9">
                  <Play className="ml-0.5 size-3.5 fill-current" />
                </span>
                <span>{content?.secondaryCtaLabel ?? "Watch Overview"}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Architectural render + floating service labels ─────────────── */}
      <div
        data-hero-art
        className={cn(
          "pointer-events-none relative z-0 order-1 aspect-[1752/640] shrink-0 md:order-none md:aspect-[1752/897]",
          // Mobile: first in the flow, enlarged, centred on the building (≈63 % of the
          // render) and cropped to a wider strip so the copy and products follow sooner.
          "-left-[63%] mt-0 w-[180%]",
          // Tablet portrait: less zoom, labels float around the architecture.
          "md:-left-[25%] md:-mt-10 md:w-[125%]",
          // Desktop: backdrop anchored right. Its bottom edge sits just above the featured
          // curve and the box is shifted down by the water band (23 %), so the building's
          // base rests on the curve. Width is capped by viewport height so the upper
          // labels always clear the header on short screens.
          // The board sits a little lower than it used to: the extra 1.25rem
          // keeps the render — and the ring of labels on it — clear of the
          // header without shrinking either. The featured panel below covers
          // the hero's lower edge, so dropping the board shows no empty band.
          "lg:absolute lg:bottom-[calc(var(--featured-overlap)+1rem)] lg:left-auto lg:right-0 lg:mt-0 lg:translate-y-[23%]",
          "lg:w-[min(86%,calc((100svh-25rem)*3.55))] xl:w-[min(90%,calc(50%+840px),calc((100svh-25rem)*3.55))]"
        )}
      >
        {/* GSAP owns this layer's transform (scroll depth); the board's CSS offset stays intact. */}
        <div data-hero-depth className="absolute inset-0">
          <div data-hero-reveal className="hero-reveal absolute inset-0">
            <div data-hero-bg className="hero-art-feather absolute inset-0">
              <Image
                src={HERO_IMAGE_SRC}
                alt="Glass architectural building carrying the SAP logo, set on a reflective lake"
                fill
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1280px) 90vw, (min-width: 1024px) 86vw, (min-width: 768px) 125vw, 180vw"
                className="object-cover object-[50%_54%] md:object-center"
              />
              {/* Readability wash under the copy column only (desktop). */}
              <div aria-hidden="true" className="hero-art-wash absolute inset-0 hidden lg:block" />
            </div>
          </div>

          <ul data-callout-ring aria-label="Core services" className="absolute inset-0 hidden md:block">
            {SERVICE_CALLOUTS.map((callout) => (
              <li key={callout.title} data-callout className="absolute z-10" style={arcAnchor(callout.angle)}>
                {/* Centring and the header clearance live on their own
                    element: GSAP folds a CSS `translate` into the transform of
                    any element it animates, so putting them on the shell or
                    the float would freeze them at their first value. */}
                <div className="hero-callout-anchor">
                  <div data-callout-float>
                    <CalloutLabel callout={callout} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Mobile: one swipeable row of service chips resting on the water line. */}
      <ul
        aria-label="Core services"
        className="relative z-10 order-2 -mt-7 flex snap-x snap-mandatory scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 pt-1 [scrollbar-width:none] sm:scroll-px-8 sm:px-8 md:hidden [&::-webkit-scrollbar]:hidden"
      >
        {SERVICE_CALLOUTS.map((callout) => (
          <li key={callout.title} data-hero-chip className="shrink-0 snap-start">
            <CalloutLabel callout={callout} compact />
          </li>
        ))}
      </ul>
    </section>
  )
}
