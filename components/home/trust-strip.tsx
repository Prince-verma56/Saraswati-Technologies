"use client"

import * as React from "react"
import Image from "next/image"
import { Container } from "@/components/layout/container"
import { TRUSTED_PARTNERS } from "@/data/mock/homepage-data"
import { gsap, ScrollTrigger, useGSAP } from "@/lib/animation/gsap"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { getSiteIntroState, SITE_INTRO_REVEAL_EVENT } from "@/components/site/site-intro"
import { cn } from "@/lib/utils"

/** Optical height per mark so wide and square logos read at the same weight. */
const LOGO_HEIGHT: Record<string, string> = {
  SAP: "h-7 sm:h-8",
  AWS: "h-7 sm:h-8",
  "Microsoft Azure": "h-7 sm:h-8",
  "Google Cloud": "h-8 sm:h-9",
  "Red Hat": "h-6 sm:h-7",
}

/**
 * Platform strip. Entrance (once, ~1.1 s): the glass card settles, the divider
 * draws, the label rises, and the official logo files resolve from the centre
 * outwards through vertical masks with a blur-to-sharp focus pull, followed by a
 * single light sweep across the row. Logos never leave their own slots, so the
 * final state is simply the responsive layout at every breakpoint.
 */
export function TrustStrip() {
  const cardRef = React.useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()

  useGSAP(
    () => {
      const card = cardRef.current
      if (!card || prefersReducedMotion) return

      const logos = Array.from(card.querySelectorAll<HTMLElement>("[data-logo-item] > img"))
      const label = card.querySelector<HTMLElement>("[data-logo-label]")
      const divider = card.querySelector<HTMLElement>("[data-logo-divider]")
      const sweep = card.querySelector<HTMLElement>("[data-logo-sweep]")
      if (logos.length === 0) return

      const introState = getSiteIntroState()
      const inView = card.getBoundingClientRect().top < window.innerHeight
      // Already on screen with no preloader covering it: never hide visible content.
      if (inView && introState === "none") return

      const compact = window.matchMedia("(max-width: 767px)").matches
      gsap.set(card, { autoAlpha: 0, y: 20 })
      gsap.set(logos, { clipPath: "inset(0% 0% 100% 0%)", yPercent: 45, filter: "blur(6px)", autoAlpha: 0 })
      gsap.set(label, { autoAlpha: 0, y: 12 })
      gsap.set(divider, { scaleY: 0 })

      let timeline: gsap.core.Timeline | undefined
      let trigger: ScrollTrigger | undefined
      let disposed = false

      const play = () => {
        if (timeline || disposed) return
        timeline = gsap.timeline({ defaults: { ease: "expo.out" } })
        timeline
          .to(card, { autoAlpha: 1, y: 0, duration: 0.7, clearProps: "transform,opacity,visibility" }, 0)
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

      if (inView) {
        // Prepared under the preloader; play as it lifts.
        if (introState === "waiting") {
          window.addEventListener(SITE_INTRO_REVEAL_EVENT, () => window.setTimeout(play, 350), { once: true })
        } else {
          play()
        }
      } else {
        trigger = ScrollTrigger.create({ trigger: card, start: "clamp(top 90%)", once: true, onEnter: play })
      }

      return () => {
        disposed = true
        trigger?.kill()
        timeline?.kill()
      }
    },
    { scope: cardRef, dependencies: [prefersReducedMotion] }
  )

  return (
    <section className="relative z-20 w-full" aria-labelledby="platforms-label">
      <Container>
        <div ref={cardRef} className="hero-glass relative flex flex-col items-center gap-6 overflow-hidden rounded-[1.75rem] px-6 py-6 sm:px-8 lg:flex-row lg:gap-10 lg:px-10">
          {/* One-time light sweep across the strip (decorative). */}
          <span
            data-logo-sweep
            aria-hidden="true"
            // Inline position: `.hero-glass > *` sets position: relative on direct children,
            // which would turn this overlay into a full-width flex item.
            style={{ position: "absolute" }}
            className="pointer-events-none invisible inset-y-0 left-0 w-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,0.85)_48%,rgba(143,182,255,0.25)_52%,transparent_70%)]"
          />
          <p
            id="platforms-label"
            data-logo-label
            className="shrink-0 text-center text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground lg:max-w-[12rem] lg:text-left"
          >
            Platforms we host <span className="text-ink">&amp; support</span>
          </p>
          <span data-logo-divider aria-hidden="true" className="hidden h-10 w-px origin-top bg-ink/10 lg:block" />
          <ul className="flex w-full flex-1 flex-wrap items-center justify-center gap-x-9 gap-y-5 sm:grid sm:grid-cols-5 sm:justify-items-center sm:gap-x-6">
            {TRUSTED_PARTNERS.map((partner) => (
              <li key={partner.name} data-logo-item className="flex h-10 items-center justify-center">
                <Image
                  src={partner.logoUrl}
                  alt={partner.alt}
                  width={partner.width}
                  height={partner.height}
                  unoptimized
                  className={cn(
                    "w-auto object-contain opacity-85 grayscale-[30%] transition-[opacity,filter,transform] duration-500 hover:-translate-y-0.5 hover:opacity-100 hover:grayscale-0",
                    LOGO_HEIGHT[partner.name] ?? "h-7"
                  )}
                />
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}
