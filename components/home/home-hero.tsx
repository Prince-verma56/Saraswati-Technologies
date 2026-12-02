"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowUpRight, Play, ShieldCheck, Zap, Layers, Users, Server, KeyRound, LockKeyhole, Headphones } from "lucide-react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { gsap, useGSAP } from "@/lib/animation/gsap"
import { announceHeroReady, getSiteIntroState, SITE_INTRO_REVEAL_EVENT } from "@/components/site/site-intro"
import { cn } from "@/lib/utils"

const heroStates = [
  {
    image: "/images/PNGS/01-sap-server-infrastructure.png",
    alt: "SAP server infrastructure",
    headline: "Enterprise-Grade SAP Infrastructure",
    accent: ["SAP"],
    description: "Reliable infrastructure and optimized environments to power your enterprise SAP operations.",
  },
  {
    image: "/images/PNGS/02-sap-cloud-infrastructure.png",
    alt: "SAP cloud infrastructure",
    headline: "SAP Hosting Without Boundaries",
    accent: ["SAP"],
    description: "Secure, scalable and high-performance managed SAP hosting for your business.",
  },
  {
    image: "/images/PNGS/03-sap-global-infinity-platform.png",
    alt: "Connected global enterprise platform",
    headline: "Connected Business. Greater Possibilities.",
    accent: ["Greater"],
    description: "Enterprise technology and SAP solutions designed to support business growth and connectivity.",
  },
  {
    image: "/images/PNGS/04-sap-digital-dashboard.png",
    alt: "SAP digital operations dashboard",
    headline: "Smarter SAP Operations",
    accent: ["Smarter"],
    description: "Streamlined SAP environments with expert management, operational visibility and ongoing support.",
  },
] as const

const serviceCards = [
  { title: "Managed SAP Hosting", description: "High-performance managed SAP infrastructure.", href: "/services", icon: Server },
  { title: "Remote Access", description: "Secure enterprise access from anywhere.", href: "/solutions", icon: KeyRound },
  { title: "Enterprise Security", description: "Reliable protection for enterprise environments.", href: "/services", icon: LockKeyhole },
  { title: "24/7 Expert Support", description: "Dedicated technical assistance around the clock.", href: "/contact", icon: Headphones },
] as const

const metrics = [
  { value: "99.9%", label: "Uptime SLA", icon: Zap },
  { value: "50+", label: "SAP Solutions", icon: Layers },
  { value: "1000+", label: "Happy Clients", icon: Users },
] as const

/** Seconds each hero state is held, including its transition. */
const STATE_DURATION = 4.2

/**
 * Desktop orbit: compact chips float around the render's silhouette (outer
 * shoulders and base), never across the SAP mark in its centre.
 */
const orbitPositions = [
  "left-[0%] top-[9%]",
  "right-[1%] top-[22%]",
  "left-[3%] bottom-[16%]",
  "right-[4%] bottom-[7%]",
] as const

function GlassServiceChip({
  service,
  index,
  className,
  compact = false,
}: {
  service: (typeof serviceCards)[number]
  index: number
  className?: string
  compact?: boolean
}) {
  const Icon = service.icon
  return (
    // Outer element is owned by the state loop (highlight/float); the link is the hit area.
    <div data-service-index={index} className={className}>
      <Link
        href={service.href}
        title={service.description}
        className={cn(
          "hero-glass group/chip pointer-events-auto flex items-center rounded-full outline-none transition-transform duration-300 hover:-translate-y-0.5",
          "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          compact ? "gap-2 py-1.5 pl-1.5 pr-3" : "gap-2.5 py-2 pl-2 pr-4"
        )}
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-brand-violet text-white shadow-[0_6px_14px_-6px_rgba(23,107,255,0.8)]",
            compact ? "size-7" : "size-8"
          )}
        >
          <Icon className="size-3.5" strokeWidth={2.2} />
        </span>
        <span className={cn("whitespace-nowrap font-bold tracking-[-0.01em] text-ink", compact ? "text-[12px]" : "text-[13px]")}>
          {service.title}
        </span>
        {!compact && (
          <ArrowUpRight className="size-3.5 shrink-0 text-ink/35 transition-[color,transform] duration-300 group-hover/chip:-translate-y-0.5 group-hover/chip:translate-x-0.5 group-hover/chip:text-primary" />
        )}
      </Link>
    </div>
  )
}

function HeadlineWords({ text, accent }: { text: string; accent: readonly string[] }) {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <span className="hero-word-mask" key={`${word}-${index}`}>
          <span className={cn("hero-word", accent.some((term) => word.startsWith(term)) && "text-primary")}>{word}</span>
        </span>
      ))}
    </>
  )
}

export function HomeHero() {
  const containerRef = React.useRef<HTMLElement>(null)
  const prefersReducedMotion = useReducedMotion()

  // Warm the decode cache for the rotating renders before their first transition.
  React.useEffect(() => {
    heroStates.slice(1).forEach(({ image }) => {
      const preload = new window.Image()
      preload.src = image
    })
  }, [])

  useGSAP(
    () => {
      const section = containerRef.current
      if (!section) return

      const visualGroups = heroStates.map((_, index) =>
        gsap.utils.toArray<HTMLElement>(`[data-hero-visual="${index}"]`, section)
      )
      const copyStates = gsap.utils.toArray<HTMLElement>("[data-hero-copy]", section)
      const serviceGroups = serviceCards.map((_, index) =>
        gsap.utils.toArray<HTMLElement>(`[data-service-index="${index}"]`, section)
      )
      const glassGroups = serviceGroups.map((group) =>
        group.map((shell) => shell.querySelector<HTMLElement>(".hero-glass")).filter((el): el is HTMLElement => el !== null)
      )
      const words = (state: number) => copyStates[state]?.querySelectorAll<HTMLElement>(".hero-word") ?? []
      const description = (state: number) => copyStates[state]?.querySelector<HTMLElement>(".hero-description")

      if (prefersReducedMotion) {
        gsap.set([...visualGroups.flat(), ...copyStates], { clearProps: "all" })
        gsap.set(visualGroups.slice(1).flat(), { autoAlpha: 0 })
        gsap.set(copyStates.slice(1), { autoAlpha: 0 })
        announceHeroReady()
        return
      }

      // With the first-visit curtain up, the hero performs its entrance beneath it.
      // Otherwise the painted first state stays as-is (no hide-then-show flash).
      const introState = getSiteIntroState()
      const introPending = introState !== "none"

      gsap.set(visualGroups.slice(1).flat(), { autoAlpha: 0 })
      gsap.set(copyStates.slice(1), { autoAlpha: 0 })
      copyStates.slice(1).forEach((_, offset) => gsap.set(words(offset + 1), { yPercent: 115 }))
      // Elements choreographed by the post-preloader entrance.
      const background = section.querySelector<HTMLElement>("[data-hero-bg]")
      const halo = section.querySelector<HTMLElement>("[data-hero-halo]")
      const badge = section.querySelector<HTMLElement>("[data-hero-badge]")
      const ctas = gsap.utils.toArray<HTMLElement>("[data-hero-ctas] > *", section)
      const metricsBar = section.querySelector<HTMLElement>("[data-hero-metrics]")
      const counters = gsap.utils.toArray<HTMLElement>("[data-count]", section)
      const header = Array.from(document.querySelectorAll<HTMLElement>("#site-header > div > div"))
      const visibleChips = serviceGroups.flat().filter((chip) => chip.offsetParent !== null)
      const depth = section.querySelector<HTMLElement>("[data-hero-depth]")

      if (introPending) {
        gsap.set(background, { scale: 1.12 })
        gsap.set(halo, { autoAlpha: 0, scale: 0.55 })
        gsap.set(words(0), { yPercent: 115, rotateX: -55, transformPerspective: 700, transformOrigin: "50% 100%" })
        gsap.set(description(0) ?? [], { autoAlpha: 0, y: 18, filter: "blur(6px)" })
        gsap.set(badge, { clipPath: "inset(0% 100% 0% 0% round 999px)" })
        gsap.set(ctas, { autoAlpha: 0, y: 26, scale: 0.92 })
        gsap.set(metricsBar, { clipPath: "inset(0% 100% 0% 0% round 16px)" })
        gsap.set(serviceGroups.flat(), { autoAlpha: 0, scale: 0.35 })
        gsap.set(visualGroups[0], { autoAlpha: 0, y: 90, scale: 0.84, rotateY: -18, rotateX: 10, transformPerspective: 1200 })
        gsap.set(header, { autoAlpha: 0, y: -18 })
      }

      // One-shot cinematic entrance, separate from the loop so it never replays.
      const intro = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } })
      if (introPending) {
        // Chips burst out of the render's centre into their orbit positions.
        const centre = depth && depth.offsetParent !== null ? depth.getBoundingClientRect() : null
        visibleChips.forEach((chip) => {
          if (!centre) return
          const box = chip.getBoundingClientRect()
          gsap.set(chip, {
            x: centre.left + centre.width / 2 - (box.left + box.width / 2),
            y: centre.top + centre.height / 2 - (box.top + box.height / 2),
          })
        })

        intro
          .to(background, { scale: 1, duration: 2, ease: "power3.out" }, 0)
          .to(halo, { autoAlpha: 1, scale: 1, duration: 1.4 }, 0.05)
          .to(visualGroups[0], { autoAlpha: 1, y: 0, scale: 1, rotateY: 0, rotateX: 0, duration: 1.5 }, 0.1)
          .to(header, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08, clearProps: "transform,opacity,visibility" }, 0.15)
          .to(badge, { clipPath: "inset(0% 0% 0% 0% round 999px)", duration: 0.8, ease: "power4.inOut", clearProps: "clipPath" }, 0.2)
          .to(words(0), { yPercent: 0, rotateX: 0, duration: 1.05, stagger: 0.07 }, 0.28)
          .to(description(0) ?? [], { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.8, clearProps: "filter" }, 0.55)
          .to(ctas, { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, stagger: 0.09, ease: "back.out(1.7)", clearProps: "transform" }, 0.7)
          .to(metricsBar, { clipPath: "inset(0% 0% 0% 0% round 16px)", duration: 1, ease: "power4.inOut", clearProps: "clipPath" }, 0.8)
          .to(serviceGroups.flat(), { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 1.2, stagger: 0.09 }, 0.75)

        // Metric values count up to their real figures, then the exact text is restored.
        counters.forEach((counter, index) => {
          const original = counter.dataset.count ?? counter.textContent ?? ""
          const match = original.match(/^([\d.]+)(.*)$/)
          if (!match) return
          const target = Number(match[1])
          const decimals = match[1].includes(".") ? 1 : 0
          const value = { current: 0 }
          counter.textContent = `0${match[2]}`
          intro.to(value, {
            current: target,
            duration: 1.4,
            ease: "power3.out",
            onUpdate: () => { counter.textContent = `${value.current.toFixed(decimals)}${match[2]}` },
            onComplete: () => { counter.textContent = original },
          }, 1 + index * 0.08)
        })
      }

      // Seamless rotation: the outgoing headline lifts out of its masks while the
      // incoming one rises in, so the copy column is never blank. Every fromTo uses
      // immediateRender: false — otherwise building the loop would apply the start
      // values of the "back to state 1" transition and hide the first state at load.
      const loop = gsap.timeline({ paused: true, repeat: -1, defaults: { ease: "power3.out" } })
      heroStates.forEach((_, index) => {
        const next = (index + 1) % heroStates.length
        const at = index * STATE_DURATION
        const out = at + STATE_DURATION - 0.75

        // The card matching the current state glows; it hands over as the copy changes.
        loop.to(serviceGroups[index], { scale: 1.035, duration: 0.5 }, at)
        loop.to(glassGroups[index], { "--glass-ring": 1, duration: 0.5 }, at)
        loop.to(serviceGroups[index], { scale: 1, duration: 0.5 }, out + 0.2)
        loop.to(glassGroups[index], { "--glass-ring": 0, duration: 0.5 }, out + 0.2)

        loop.to(words(index), { yPercent: -112, duration: 0.55, stagger: 0.03, ease: "power3.in" }, out)
        loop.to(description(index) ?? [], { autoAlpha: 0, y: -8, duration: 0.4, ease: "power2.in" }, out)
        loop.set(copyStates[index], { autoAlpha: 0, attr: { "aria-hidden": "true" } }, out + 0.62)
        loop.set(words(index), { yPercent: 115 }, out + 0.62)

        loop.set(copyStates[next], { autoAlpha: 1, attr: { "aria-hidden": "false" } }, out + 0.3)
        loop.fromTo(words(next), { yPercent: 115 }, { yPercent: 0, duration: 0.8, stagger: 0.05, ease: "expo.out", immediateRender: false }, out + 0.32)
        loop.fromTo(description(next) ?? [], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, immediateRender: false }, out + 0.5)

        loop.to(visualGroups[index], { autoAlpha: 0, scale: 0.94, y: -14, duration: 0.7, ease: "power2.inOut" }, out)
        loop.fromTo(
          visualGroups[next],
          { autoAlpha: 0, scale: 1.06, y: 22 },
          { autoAlpha: 1, scale: 1, y: 0, duration: 1, ease: "expo.out", immediateRender: false },
          out + 0.28
        )
      })

      const start = () => {
        intro.play(0)
        loop.play(0)
      }
      if (introState === "waiting") {
        window.addEventListener(SITE_INTRO_REVEAL_EVENT, start, { once: true })
      } else {
        start()
      }
      // Start states are set: the curtain may now lift.
      announceHeroReady()

      const media = gsap.matchMedia()
      media.add("(min-width: 1280px) and (pointer: fine)", () => {
        const stage = section.querySelector<HTMLElement>("[data-hero-stage]")
        const depth = section.querySelector<HTMLElement>("[data-hero-depth]")
        if (!stage || !depth) return

        // Scroll-away: the stage recedes as the hero leaves the viewport.
        gsap.to(stage, {
          yPercent: -8,
          autoAlpha: 0.4,
          ease: "none",
          scrollTrigger: { trigger: section, start: "top top", end: "bottom top", scrub: 0.6 },
        })

        // Pointer depth: render and cards move on different planes.
        const renderX = gsap.quickTo(depth, "x", { duration: 0.9, ease: "power3.out" })
        const renderY = gsap.quickTo(depth, "y", { duration: 0.9, ease: "power3.out" })
        const onMove = (event: PointerEvent) => {
          const bounds = section.getBoundingClientRect()
          const x = (event.clientX - bounds.left) / bounds.width - 0.5
          const y = (event.clientY - bounds.top) / bounds.height - 0.5
          renderX(x * 18)
          renderY(y * 12)
        }
        const onLeave = () => {
          renderX(0)
          renderY(0)
        }
        section.addEventListener("pointermove", onMove)
        section.addEventListener("pointerleave", onLeave)
        return () => {
          section.removeEventListener("pointermove", onMove)
          section.removeEventListener("pointerleave", onLeave)
        }
      })

      return () => {
        window.removeEventListener(SITE_INTRO_REVEAL_EVENT, start)
        media.revert()
        intro.kill()
        loop.kill()
      }
    },
    { scope: containerRef, dependencies: [prefersReducedMotion] }
  )

  return (
    <section
      id="hero-frame"
      ref={containerRef}
      className="relative isolate flex min-h-[100svh] w-full flex-col overflow-hidden pb-10 pt-[7.5rem] sm:pt-[8.5rem] xl:justify-center xl:pb-12"
      aria-labelledby="hero-heading"
    >
      <div data-hero-bg className="absolute inset-0 -z-20" aria-hidden="true">
        <Image
          src="/images/hero/HeroSectionImg.png"
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="100vw"
          className="object-cover object-[62%_center] md:object-[68%_center]"
        />
      </div>
      {/* Legibility wash for the copy column; light enough to keep the scene visible. */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-white/75 via-white/30 to-transparent xl:from-white/60 xl:via-white/10" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-background" aria-hidden="true" />

      <Container fluid className="mx-auto w-full max-w-[1680px] px-5 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20">
        <div className="grid w-full items-center gap-10 xl:grid-cols-12 xl:gap-6">
          {/* ── Copy column ─────────────────────────────────────────────── */}
          <div className="min-w-0 xl:col-span-6 2xl:col-span-5">
            <div data-hero-intro data-hero-badge className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-3.5 py-1.5 shadow-[0_8px_24px_-14px_rgba(16,43,117,0.4)] backdrop-blur-xl">
              <ShieldCheck className="size-4 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">SAP Silver Partner</span>
            </div>

            <div className="relative mt-6 grid grid-cols-1" aria-live="polite" aria-atomic="true">
              {heroStates.map((state, index) => (
                <div
                  key={state.headline}
                  data-hero-copy
                  // Bottom-aligned: the description always sits directly above the CTAs.
                  className="col-start-1 row-start-1 min-w-0 self-end"
                  aria-hidden={index !== 0}
                >
                  <h1
                    id={index === 0 ? "hero-heading" : undefined}
                    className="hero-heading-shadow max-w-[21ch] text-balance text-[clamp(2.3rem,1.25rem+2.85vw,3.95rem)] font-extrabold leading-[1.04] tracking-[-0.045em] text-ink"
                  >
                    <HeadlineWords text={state.headline} accent={state.accent} />
                  </h1>
                  <p className="hero-description hero-copy-shadow mt-5 max-w-[34rem] text-[clamp(1rem,0.94rem+0.3vw,1.175rem)] leading-relaxed text-body">
                    {state.description}
                  </p>
                </div>
              ))}
            </div>

            <div data-hero-intro data-hero-ctas className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Button
                size="lg"
                className="group/cta h-12 w-full gap-2 rounded-full bg-gradient-to-br from-primary to-[#1456dc] px-7 font-bold text-white shadow-[0_14px_30px_-12px_rgba(23,107,255,0.7)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-12px_rgba(23,107,255,0.8)] sm:w-auto"
                render={<Link href="/solutions" />}
              >
                <span>Explore Solutions</span>
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12 w-full gap-2.5 rounded-full border border-white/80 bg-white/55 px-6 font-semibold text-ink shadow-[0_10px_26px_-16px_rgba(16,43,117,0.45)] backdrop-blur-xl transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:bg-white/85 hover:text-deep-blue sm:w-auto"
                render={<Link href="/about" />}
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-primary text-white"><Play className="ml-0.5 size-3 fill-current" /></span>
                <span>Watch Overview</span>
              </Button>
            </div>

            {/* Metrics docked under the CTAs as one glass bar. */}
            <dl data-hero-intro data-hero-metrics className="hero-glass mt-8 grid w-full max-w-[34rem] grid-cols-3 divide-x divide-ink/[0.07] rounded-2xl p-1.5">
              {metrics.map(({ value, label, icon: Icon }) => (
                <div key={label} className="flex min-w-0 flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
                  <Icon className="hidden size-4 shrink-0 text-primary sm:block" />
                  <div className="min-w-0">
                    <dt className="sr-only">{label}</dt>
                    <dd data-count={value} className="text-lg font-extrabold leading-none tracking-tight text-ink tabular-nums sm:text-xl">{value}</dd>
                    <dd className="mt-1 truncate text-[11px] font-medium text-muted-foreground sm:text-xs">{label}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>

          {/* ── Visual stage ────────────────────────────────────────────── */}
          <div data-hero-stage className="relative min-w-0 xl:col-span-6 2xl:col-span-7">
            {/* Desktop: render centred in its stage, cards orbiting its corners. */}
            <div className="relative hidden h-[min(66vh,640px)] min-h-[520px] xl:block">
              {/* Render sits left of centre so it lands inside the background's arch glow. */}
              <div data-hero-depth className="absolute inset-[7%_17%_7%_3%] [perspective:1200px]" aria-hidden="true">
                <div data-hero-halo className="absolute inset-[12%] rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.22),rgba(115,86,245,0.08)_55%,transparent)] blur-2xl" />
                {heroStates.map((state, index) => (
                  <div key={state.image} data-hero-visual={index} className="absolute inset-0 transform-gpu">
                    <Image src={state.image} alt="" fill loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} sizes="(max-width: 1536px) 40vw, 600px" className="object-contain drop-shadow-[0_40px_50px_rgba(16,43,117,0.28)]" />
                  </div>
                ))}
              </div>
              {serviceCards.map((service, index) => (
                <GlassServiceChip
                  key={service.title}
                  service={service}
                  index={index}
                  className={cn("absolute z-20", orbitPositions[index])}
                />
              ))}
            </div>

            {/* Mobile / tablet: render, then a compact 2×2 glass grid tucked under it. */}
            <div className="xl:hidden">
              <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px]" aria-hidden="true">
                {heroStates.map((state, index) => (
                  <div key={state.image} data-hero-visual={index} className="absolute inset-0 transform-gpu">
                    <Image src={state.image} alt="" fill loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} sizes="(max-width: 768px) 100vw, 560px" className="object-contain drop-shadow-[0_28px_36px_rgba(16,43,117,0.25)]" />
                  </div>
                ))}
              </div>
              <div className="relative z-10 mx-auto -mt-4 flex max-w-[560px] flex-wrap justify-center gap-2">
                {serviceCards.map((service, index) => (
                  <GlassServiceChip key={service.title} service={service} index={index} compact />
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
