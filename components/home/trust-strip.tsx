"use client"

import * as React from "react"
import Image from "next/image"
import { TRUSTED_PARTNERS, type TrustedPartner } from "@/data/mock/homepage-data"
import { gsap, ScrollTrigger, useGSAP } from "@/lib/animation/gsap"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { getSiteIntroState, SITE_INTRO_REVEAL_EVENT } from "@/components/site/site-intro"
import { HERO_DOCK_EVENT } from "@/components/home/home-frame"
import { cn } from "@/lib/utils"

/** Optical height per mark (mobile → desktop) so wide and square logos read at the same weight. */
const LOGO_HEIGHT: Record<string, string> = {
  SAP: "h-[18px] md:h-[22px] xl:h-[25px] 2xl:h-7",
  AWS: "h-5 md:h-6 xl:h-[27px] 2xl:h-[30px]",
  "Microsoft Azure": "h-[18px] md:h-[22px] xl:h-[25px] 2xl:h-7",
  "Red Hat": "h-[17px] md:h-5 xl:h-[22px] 2xl:h-6",
}

/**
 * `google-cloud.png` (250 × 89) carries wide transparent margins: the wordmark
 * occupies x 50–194, y 34–57. The mark is cropped to that box so it reads at
 * the same weight as the other logos instead of as a tiny caption.
 */
const GOOGLE_CLOUD_BOX = { x: 50, y: 34, w: 144, h: 23, canvasW: 250, canvasH: 89 }

const markClassName =
  "opacity-85 grayscale-[30%] transition-[opacity,filter,transform] duration-500 group-hover/logo:-translate-y-0.5 group-hover/logo:opacity-100 group-hover/logo:grayscale-0"

function PartnerMark({ partner }: { partner: TrustedPartner }) {
  if (partner.name === "Google Cloud") {
    const box = GOOGLE_CLOUD_BOX
    return (
      <span className={cn("relative block h-[13px] overflow-hidden md:h-[15px] xl:h-[17px] 2xl:h-[19px]", markClassName)} style={{ aspectRatio: `${box.w} / ${box.h}` }}>
        <Image
          src={partner.logoUrl}
          alt={partner.alt}
          width={partner.width}
          height={partner.height}
          unoptimized
          className="absolute max-w-none"
          style={{
            width: `${(box.canvasW / box.w) * 100}%`,
            height: `${(box.canvasH / box.h) * 100}%`,
            left: `${-(box.x / box.w) * 100}%`,
            top: `${-(box.y / box.h) * 100}%`,
          }}
        />
      </span>
    )
  }

  const image = (
    <Image
      src={partner.logoUrl}
      alt={partner.alt}
      width={partner.width}
      height={partner.height}
      unoptimized
      className={cn("w-auto object-contain", LOGO_HEIGHT[partner.name] ?? "h-5", partner.name !== "Microsoft Azure" && markClassName)}
    />
  )

  // The Azure file is the "A" symbol only; the wordmark sits beside it (as in the approved reference).
  if (partner.name === "Microsoft Azure") {
    return (
      <span className={cn("flex items-center gap-1.5", markClassName)}>
        {image}
        <span aria-hidden="true" className="hidden text-[10.5px] font-semibold leading-[1.1] tracking-[-0.01em] text-ink/75 md:block xl:text-[11.5px] 2xl:text-xs">
          Microsoft
          <br />
          Azure
        </span>
      </span>
    )
  }

  return image
}

/**
 * "Platforms we host & support" dock. It floats on the curved boundary between
 * the homepage hero and the featured showcase (the parent positions it). It is a
 * single glass pill on md+ and a label-over-logos card on mobile.
 *
 * Entrance (once): the dock settles, the divider draws, the label rises and the
 * logos resolve from the centre outwards through vertical masks with a
 * blur-to-sharp focus pull, followed by one light sweep. Under the first-load
 * curtain the hero entrance cues it (HERO_DOCK_EVENT) right after the curved panel
 * rises; a fallback timer guarantees it appears even without that cue.
 */
export function TrustStrip({ className }: { className?: string }) {
  const cardRef = React.useRef<HTMLElement>(null)
  const prefersReducedMotion = useReducedMotion()

  useGSAP(
    () => {
      const card = cardRef.current
      if (!card || prefersReducedMotion) return

      const logos = Array.from(card.querySelectorAll<HTMLElement>("[data-logo-item]"))
      const label = card.querySelector<HTMLElement>("[data-logo-label]")
      const divider = card.querySelector<HTMLElement>("[data-logo-divider]")
      const sweep = card.querySelector<HTMLElement>("[data-logo-sweep]")
      if (logos.length === 0) return

      const introState = getSiteIntroState()
      const inView = card.getBoundingClientRect().top < window.innerHeight
      // Already on screen with no preloader covering it: never hide visible content.
      if (inView && introState === "none") return

      const compact = window.matchMedia("(max-width: 767px)").matches
      gsap.set(card, { autoAlpha: 0, y: 14, scale: 0.97 })
      gsap.set(logos, { clipPath: "inset(0% 0% 100% 0%)", yPercent: 45, filter: "blur(6px)", autoAlpha: 0 })
      gsap.set(label, { autoAlpha: 0, y: 10 })
      gsap.set(divider, { scaleY: 0 })

      let timeline: gsap.core.Timeline | undefined
      let trigger: ScrollTrigger | undefined
      let timer: number | undefined
      let disposed = false

      const play = () => {
        if (timeline || disposed) return
        timeline = gsap.timeline({ defaults: { ease: "expo.out" } })
        timeline
          .to(card, { autoAlpha: 1, y: 0, scale: 1, duration: 0.75, clearProps: "transform,opacity,visibility" }, 0)
          .to(divider, { scaleY: 1, duration: 0.6, clearProps: "transform" }, 0.15)
          .to(label, { autoAlpha: 1, y: 0, duration: 0.6, clearProps: "transform,opacity,visibility" }, 0.18)
          .to(
            logos,
            {
              clipPath: "inset(0% 0% 0% 0%)",
              yPercent: 0,
              filter: "blur(0px)",
              autoAlpha: 1,
              duration: 0.75,
              stagger: { each: compact ? 0.05 : 0.07, from: "center" },
              clearProps: "clipPath,transform,filter,opacity,visibility",
            },
            0.2
          )
        if (sweep) {
          timeline
            .fromTo(sweep, { xPercent: -120, autoAlpha: 1 }, { xPercent: 120, duration: 1.1, ease: "power2.inOut" }, 0.55)
            .set(sweep, { autoAlpha: 0 })
        }
      }
      const armFallback = () => {
        timer = window.setTimeout(play, 3200)
      }

      if (inView) {
        window.addEventListener(HERO_DOCK_EVENT, play, { once: true })
        if (introState === "waiting") window.addEventListener(SITE_INTRO_REVEAL_EVENT, armFallback, { once: true })
        else armFallback()
      } else {
        trigger = ScrollTrigger.create({ trigger: card, start: "clamp(top 92%)", once: true, onEnter: play })
      }

      return () => {
        disposed = true
        window.removeEventListener(HERO_DOCK_EVENT, play)
        window.removeEventListener(SITE_INTRO_REVEAL_EVENT, armFallback)
        if (timer !== undefined) window.clearTimeout(timer)
        trigger?.kill()
        timeline?.kill()
      }
    },
    // revertOnUpdate: the hydration pass runs with motion on; when reduced motion is
    // detected, its hidden start state must be reverted, not left behind.
    { scope: cardRef, dependencies: [prefersReducedMotion], revertOnUpdate: true }
  )

  return (
    <section
      ref={cardRef}
      aria-labelledby="platforms-label"
      className={cn(
        "hero-glass relative flex w-full flex-col items-center gap-2.5 overflow-hidden rounded-[1.375rem] px-4 py-3",
        "md:h-[3.25rem] md:w-auto md:flex-row md:gap-5 md:rounded-full md:py-0 md:pl-6 md:pr-7 xl:h-14 2xl:h-[3.75rem] 2xl:gap-6 2xl:pl-7 2xl:pr-8",
        className
      )}
    >
      {/* One-time light sweep across the dock (decorative). */}
      <span
        data-logo-sweep
        aria-hidden="true"
        // Inline position: `.hero-glass > *` sets position: relative on direct children.
        style={{ position: "absolute" }}
        className="pointer-events-none invisible inset-y-0 left-0 w-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,0.85)_48%,rgba(143,182,255,0.25)_52%,transparent_70%)]"
      />
      <p
        id="platforms-label"
        data-logo-label
        className="shrink-0 text-center text-[10px] font-semibold uppercase leading-[1.4] tracking-[0.16em] text-muted-foreground md:text-left 2xl:text-[10.5px]"
      >
        Platforms we host <br className="hidden md:block" />
        <span className="text-ink">&amp; support</span>
      </p>
      <span data-logo-divider aria-hidden="true" className="hidden h-7 w-px origin-top bg-ink/10 md:block 2xl:h-8" />
      <ul className="flex w-full items-center justify-between gap-2 md:w-auto md:justify-start md:gap-6 xl:gap-5 2xl:gap-9">
        {TRUSTED_PARTNERS.map((partner) => (
          <li key={partner.name} data-logo-item className="group/logo flex h-7 items-center justify-center xl:h-8">
            <PartnerMark partner={partner} />
          </li>
        ))}
      </ul>
    </section>
  )
}
