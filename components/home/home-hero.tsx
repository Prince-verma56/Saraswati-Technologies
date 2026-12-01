"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import {
  ArrowUpRight,
  Play,
  ShieldCheck,
  Zap,
  Layers,
  Users,
} from "lucide-react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { gsap, useGSAP } from "@/lib/animation/gsap"
import CometDial from "@/components/ui/comet-dial"

export function HomeHero() {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const preloaderRef = React.useRef<HTMLDivElement>(null)
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const posterRef = React.useRef<HTMLImageElement>(null)
  const wordmarkRef = React.useRef<HTMLDivElement>(null)

  // Guard refs so video playback runs strictly once
  const videoStartedRef = React.useRef(false)
  const videoEndedRef = React.useRef(false)

  const prefersReducedMotion = useReducedMotion()
  const [isEnhanced, setIsEnhanced] = React.useState(false)
  const [phase, setPhase] = React.useState<"loading" | "intro" | "complete">("loading")
  const [introTriggered, setIntroTriggered] = React.useState(false)
  const [minimumElapsed, setMinimumElapsed] = React.useState(false)
  const [readiness, setReadiness] = React.useState({
    poster: false,
    metadata: false,
    frame: false,
    fallbackReady: false,
    failed: false,
  })

  const progressTarget = readiness.fallbackReady || readiness.failed || readiness.poster
    ? 100
    : readiness.frame
      ? 82
      : readiness.metadata
        ? 52
        : 8
  const displayProgress = minimumElapsed ? progressTarget : Math.min(progressTarget, 92)
  const preloaderActive = isEnhanced && phase !== "complete" && !prefersReducedMotion

  // Opt into the loading curtain only after client enhancement is available.
  // SSR and script-failure paths therefore keep the hero and header readable.
  React.useEffect(() => {
    if (prefersReducedMotion) return

    const enhancementFrame = requestAnimationFrame(() => {
      document.documentElement.dataset.entryMotionReady = "true"
      document.documentElement.dataset.sitePreloaderActive = "true"
      setIsEnhanced(true)
    })
    return () => {
      cancelAnimationFrame(enhancementFrame)
      delete document.documentElement.dataset.entryMotionReady
      // Clear the scroll handoff flag even if navigation/unmount happens before
      // the visual curtain state has mounted and installed its own cleanup.
      delete document.documentElement.dataset.sitePreloaderActive
    }
  }, [prefersReducedMotion])

  // Freeze the real page while the body-level loading curtain is visible.
  React.useEffect(() => {
    if (!preloaderActive) return

    const root = document.documentElement
    const body = document.body
    const scrollY = window.scrollY
    const previousRootOverflow = root.style.overflow
    const previousRootOverscroll = root.style.overscrollBehavior
    const previousBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }
    const preventScrollKeys = (event: KeyboardEvent) => {
      if ([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
        event.preventDefault()
      }
    }

    root.dataset.sitePreloaderActive = "true"
    root.style.overflow = "hidden"
    root.style.overscrollBehavior = "none"
    body.style.position = "fixed"
    body.style.top = `-${scrollY}px`
    body.style.left = "0"
    body.style.right = "0"
    body.style.width = "100%"
    body.style.overflow = "hidden"
    window.addEventListener("keydown", preventScrollKeys, true)

    return () => {
      window.removeEventListener("keydown", preventScrollKeys, true)
      root.style.overflow = previousRootOverflow
      root.style.overscrollBehavior = previousRootOverscroll
      body.style.position = previousBody.position
      body.style.top = previousBody.top
      body.style.left = previousBody.left
      body.style.right = previousBody.right
      body.style.width = previousBody.width
      body.style.overflow = previousBody.overflow
      delete root.dataset.sitePreloaderActive
      window.scrollTo(0, scrollY)
    }
  }, [preloaderActive])

  // Keep the brand reveal long enough to feel intentional, even when media is cached.
  React.useEffect(() => {
    if (!isEnhanced || prefersReducedMotion) return

    const minimumTimer = window.setTimeout(() => setMinimumElapsed(true), 2400)
    return () => window.clearTimeout(minimumTimer)
  }, [isEnhanced, prefersReducedMotion])

  // Inspect cached media readiness on mount and guarantee fallback completion
  React.useEffect(() => {
    const video = videoRef.current
    if (posterRef.current?.complete && posterRef.current.naturalWidth > 0) {
      setReadiness((current) => ({ ...current, poster: true }))
    }
    if (video) {
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
        setReadiness((current) => ({ ...current, metadata: true }))
      }
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        setReadiness((current) => ({ ...current, frame: true }))
      }
    }

    // Never leave users waiting on preloader if network/video buffers slowly
    const fallbackTimer = setTimeout(() => {
      setReadiness((current) => ({ ...current, fallbackReady: true }))
    }, 800)

    return () => clearTimeout(fallbackTimer)
  }, [])

  // Start background video strictly once (and pause cleanly when reduced motion is active)
  React.useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (prefersReducedMotion) {
      video.pause()
      return
    }

    if (phase === "intro" && !videoStartedRef.current && !videoEndedRef.current) {
      videoStartedRef.current = true
      video.loop = false
      video.currentTime = 0
      void video.play().catch(() => {
        setReadiness((current) => ({ ...current, failed: true }))
      })
    }
  }, [phase, prefersReducedMotion])

  // Pure typographic preloader wordmark entrance (no image in preloader)
  useGSAP(
    () => {
      if (prefersReducedMotion || !isEnhanced) return
      const wordmark = wordmarkRef.current
      if (!wordmark) return

      gsap.fromTo(
        wordmark,
        { autoAlpha: 0, y: 14 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.6,
          ease: "power3.out",
          clearProps: "opacity,visibility,transform",
        }
      )
    },
    { scope: containerRef, dependencies: [isEnhanced, prefersReducedMotion] }
  )

  // Let the dial settle after its minimum presentation time and final readiness value.
  React.useEffect(() => {
    if (
      !isEnhanced ||
      prefersReducedMotion ||
      phase !== "loading" ||
      progressTarget < 100 ||
      !minimumElapsed
    ) {
      return
    }

    const introTimer = window.setTimeout(() => {
      setIntroTriggered(true)
      setPhase((current) => (current === "loading" ? "intro" : current))
    }, 280)

    return () => window.clearTimeout(introTimer)
  }, [isEnhanced, minimumElapsed, phase, prefersReducedMotion, progressTarget])

  // If an animation runtime fails after enhancement, restore a visible hero.
  React.useEffect(() => {
    if (!isEnhanced || prefersReducedMotion) return

    const safetyTimer = window.setTimeout(() => {
      const section = containerRef.current
      const header = document.getElementById("site-header")
      if (section?.dataset.entryState === "complete") return
      if (section) section.dataset.entryState = "complete"
      if (header) header.dataset.entryState = "complete"
      setPhase("complete")
    }, 5000)

    return () => window.clearTimeout(safetyTimer)
  }, [isEnhanced, prefersReducedMotion])

  // Handle prefers-reduced-motion immediate completion
  React.useEffect(() => {
    if (!prefersReducedMotion) return

    const section = containerRef.current
    const header = document.getElementById("site-header")

    if (section) {
      section.dataset.entryState = "complete"
      gsap.set(section.querySelectorAll<HTMLElement>(".hero-entry-content, .hero-title-line"), {
        clearProps: "all",
      })
    }
    if (header) {
      header.dataset.entryState = "complete"
      gsap.set(
        [
          header,
          ...Array.from(
            header.querySelectorAll<HTMLElement>(
              "[data-hero-nav-brand], [data-hero-nav-item], [data-hero-nav-actions]"
            )
          ),
        ],
        { clearProps: "all" }
      )
    }
  }, [prefersReducedMotion])

  // Unified Hero Curtain Lift & Text Reveal Choreography (StrictMode-safe, runs from 0 -> target without reverting on completion)
  React.useEffect(() => {
    if (prefersReducedMotion || !introTriggered) return

    const section = containerRef.current
    const preloader = preloaderRef.current
    const header = document.getElementById("site-header")
    const video = section?.querySelector<HTMLVideoElement>(".hero-background-video")
    if (!section || !preloader) return

    const ctx = gsap.context(() => {
      const brand = header?.querySelector<HTMLElement>("[data-hero-nav-brand]")
      const navItems = header?.querySelectorAll<HTMLElement>("[data-hero-nav-item]")
      const navActions = header?.querySelector<HTMLElement>("[data-hero-nav-actions]")
      const eyebrow = section.querySelector<HTMLElement>(".hero-eyebrow")
      const titleLines = section.querySelectorAll<HTMLElement>(".hero-title-line")
      const copy = section.querySelector<HTMLElement>(".hero-copy")
      const ctas = section.querySelectorAll<HTMLElement>(".hero-cta-item")
      const metrics = section.querySelector<HTMLElement>(".hero-metrics-pill")

      // Set clean initial hidden states BEFORE revealing visibility
      if (video) gsap.set(video, { scale: 1.03, filter: "blur(10px)" })
      if (header) gsap.set(header, { autoAlpha: 0, y: -12 })
      if (brand) gsap.set(brand, { autoAlpha: 0, x: -8 })
      if (navItems?.length) gsap.set(navItems, { autoAlpha: 0, y: -6 })
      if (navActions) gsap.set(navActions, { autoAlpha: 0, y: -6 })
      if (eyebrow) gsap.set(eyebrow, { autoAlpha: 0, y: 12 })
      if (titleLines.length) gsap.set(titleLines, { autoAlpha: 0, yPercent: 105 })
      if (copy) gsap.set(copy, { autoAlpha: 0, y: 14 })
      if (ctas.length) gsap.set(ctas, { autoAlpha: 0, y: 12, scale: 0.98 })
      if (metrics) gsap.set(metrics, { autoAlpha: 0, y: 12 })

      const timeline = gsap.timeline({
        defaults: { ease: "power3.out" },
        onComplete: () => {
          section.dataset.entryState = "complete"
          if (header) header.dataset.entryState = "complete"
          gsap.set(
            [
              section.querySelectorAll<HTMLElement>(".hero-entry-content"),
              titleLines,
              ctas,
            ],
            { clearProps: "transform,opacity,visibility" }
          )
          setPhase("complete")
        },
      })

      // 1. Curtain lifts smoothly while video settles
      timeline
        .to(
          preloader,
          {
            yPercent: -102,
            autoAlpha: 0,
            duration: 0.92,
            ease: "power2.inOut",
            onComplete: () => {
              preloader.style.display = "none"
            },
          },
          0
        )
        .to(
          video ?? [],
          {
            scale: 1,
            filter: "blur(0px)",
            duration: 0.85,
            ease: "power2.out",
            clearProps: "filter,transform",
          },
          0.1
        )
        .call(
          () => {
            section.dataset.entryState = "revealing"
            if (header) header.dataset.entryState = "revealing"
          },
          undefined,
          0.35
        )
        .addLabel("reveal", 0.38)

      // 2. Header bar + nav items
      if (header) {
        timeline.to(header, { autoAlpha: 1, y: 0, duration: 0.42 }, "reveal")
      }
      if (brand) {
        timeline.to(brand, { autoAlpha: 1, x: 0, duration: 0.36 }, "reveal+=0.05")
      }
      if (navItems?.length) {
        timeline.to(
          navItems,
          { autoAlpha: 1, y: 0, duration: 0.34, stagger: 0.04 },
          "reveal+=0.06"
        )
      }
      if (navActions) {
        timeline.to(navActions, { autoAlpha: 1, y: 0, duration: 0.34 }, "reveal+=0.08")
      }

      // 3. Cohesive, complete hero text reveal (no chunks or cut lines)
      if (eyebrow) {
        timeline.to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.38 }, "reveal+=0.14")
      }
      if (titleLines.length) {
        timeline.to(
          titleLines,
          {
            autoAlpha: 1,
            yPercent: 0,
            duration: 0.62,
            stagger: 0.09,
            ease: "power3.out",
          },
          "reveal+=0.22"
        )
      }
      if (copy) {
        timeline.to(copy, { autoAlpha: 1, y: 0, duration: 0.45 }, "reveal+=0.48")
      }
      if (ctas.length) {
        timeline.to(
          ctas,
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.08 },
          "reveal+=0.6"
        )
      }
      if (metrics) {
        timeline.to(metrics, { autoAlpha: 1, y: 0, duration: 0.42 }, "reveal+=0.72")
        const counters = Array.from(
          metrics.querySelectorAll<HTMLElement>("[data-count-target]")
        )
        counters.forEach((element) => {
          const target = Number(element.dataset.countTarget)
          const decimals = Number(element.dataset.countDecimals ?? 0)
          const suffix = element.dataset.countSuffix ?? ""
          const counter = { value: 0 }
          timeline.fromTo(
            counter,
            { value: 0 },
            {
              value: target,
              duration: 0.95,
              ease: "power2.out",
              onStart: () => {
                element.textContent = `${(0).toFixed(decimals)}${suffix}`
              },
              onUpdate: () => {
                element.textContent = `${counter.value.toFixed(decimals)}${suffix}`
              },
              onComplete: () => {
                element.textContent = `${target.toFixed(decimals)}${suffix}`
              },
            },
            "reveal+=0.76"
          )
        })
      }
    }, section)

    return () => {
      // Only revert on unmount or if introTriggered/reducedMotion changes (NOT when phase becomes "complete")
      ctx.revert()
    }
  }, [introTriggered, prefersReducedMotion])

  // Preserve the signature scroll-linked mask as the hero moves out of view.
  useGSAP(
    () => {
      if (prefersReducedMotion) return

      const frame = containerRef.current
      if (!frame) return

      const media = gsap.matchMedia()
      media.add("(min-width: 1024px)", () => {
        gsap.set(frame, {
          clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
          borderRadius: "0px",
        })

        gsap.to(frame, {
          clipPath: "polygon(5% 0%, 95% 0%, 92% 90%, 8% 96%)",
          borderRadius: "0px 0px 2.5rem 2.5rem",
          ease: "none",
          scrollTrigger: {
            trigger: frame,
            start: "top top",
            end: "bottom top",
            scrub: 0.7,
          },
        })
      })

      return () => media.revert()
    },
    { scope: containerRef, dependencies: [prefersReducedMotion] }
  )

  const entryState = !isEnhanced || prefersReducedMotion
    ? "complete"
    : phase === "loading"
      ? "loading"
      : phase === "intro"
        ? "revealing"
        : "complete"

  return (
    <section
      id="hero-frame"
      ref={containerRef}
      data-entry-state={entryState}
      className="relative isolate w-full min-h-[100svh] pt-20 pb-7 md:pt-24 lg:pt-28 md:pb-16 lg:pb-20 flex flex-col justify-between md:justify-center"
      aria-labelledby="hero-heading"
    >
      {/* Full-bleed hero video (plays once and freezes on ending frame), with approved hero artwork poster */}
      <div className="hero-image-reveal absolute inset-0 z-0 w-full h-full pointer-events-none select-none overflow-hidden">
        <Image
          src="/images/hero/homepage-video-poster.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          onLoad={() => setReadiness((current) => ({ ...current, poster: true }))}
          onError={() => setReadiness((current) => ({ ...current, poster: true }))}
          ref={posterRef}
          className="hero-video-poster object-cover object-[72%_48%] md:object-[82%_center] lg:object-[85%_center] xl:object-[86%_center] 2xl:object-[87%_center] transform-gpu"
        />
        <video
          ref={videoRef}
          className="hero-background-video absolute inset-0 size-full object-cover object-[72%_48%] md:object-[82%_center] lg:object-[85%_center] xl:object-[86%_center] 2xl:object-[87%_center]"
          src="/videos/HeroSectionVideo2.mp4"
          poster="/images/hero/homepage-video-poster.jpg"
          muted
          playsInline
          loop={false}
          preload="auto"
          aria-hidden="true"
          onLoadedMetadata={() => setReadiness((current) => ({ ...current, metadata: true }))}
          onLoadedData={() => setReadiness((current) => ({ ...current, frame: true }))}
          onEnded={(e) => {
            videoEndedRef.current = true
            e.currentTarget.pause()
          }}
          onError={() => setReadiness((current) => ({ ...current, failed: true }))}
        />

        {/* Desktop (md+): Minimal left-side glassmorphism wash so right 3D artwork stays crisp */}
        <div
          className="hidden md:block absolute inset-y-0 left-0 w-[56%] lg:w-[52%] xl:w-[48%] 2xl:w-[45%] pointer-events-none"
          style={{
            background:
              "linear-gradient(to right, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.22) 52%, rgba(255, 255, 255, 0.05) 82%, transparent 100%)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            maskImage:
              "linear-gradient(to right, black 0%, black 65%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, black 0%, black 65%, transparent 100%)",
          }}
        />

        {/* Mobile (< md): Split top & bottom soft readability gradients leaving middle showcase window completely clear */}
        <div
          className="md:hidden absolute inset-x-0 top-0 h-[42%] pointer-events-none"
          style={{
            background:
              "linear-gradient(to bottom, rgba(247, 249, 255, 0.88) 0%, rgba(247, 249, 255, 0.56) 62%, transparent 100%)",
          }}
        />
        <div
          className="md:hidden absolute inset-x-0 bottom-0 h-[34%] pointer-events-none"
          style={{
            background:
              "linear-gradient(to top, rgba(247, 249, 255, 0.90) 0%, rgba(247, 249, 255, 0.52) 60%, transparent 100%)",
          }}
        />
      </div>

      {/* Pure Typographic Preloader (no images) */}
      {preloaderActive && typeof document !== "undefined" && createPortal(
        <div
          ref={preloaderRef}
          className="hero-entry-preloader fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto px-5 py-8 sm:px-8 lg:px-12"
          role="status"
          aria-live="polite"
          aria-label="Loading the SAP hosting experience"
        >
          <div className="mx-auto flex min-h-[min(680px,calc(100svh-4rem))] w-full max-w-[1440px] flex-col justify-center">
            <div className="mb-10 flex items-center gap-3 sm:mb-14">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#176BFF] via-[#102B75] to-[#7356F5] text-white shadow-soft sm:size-10">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:text-xs sm:tracking-[0.2em]">
                SAP Hosting &amp; Cloud Managed Services
              </span>
              <span aria-hidden="true" className="ml-2 h-px flex-1 bg-border/80" />
            </div>

            <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
              <div ref={wordmarkRef} className="hero-preloader-wordmark text-center font-semibold text-ink lg:text-left" aria-hidden="true">
                <p className="text-[clamp(2.3rem,9.3vw,9rem)] leading-[0.84] tracking-[-0.075em]">
                  <span className="block">Saraswati</span>
                  <span className="mt-1 block text-primary sm:mt-2">Technologies</span>
                </p>
              </div>

              <div className="flex items-center justify-center gap-4 text-left sm:gap-6 lg:flex-col lg:gap-3">
                <div aria-hidden="true">
                  <CometDial
                    value={displayProgress}
                    min={0}
                    max={100}
                    unit=""
                    label="Loading the SAP hosting experience"
                    accent="#176bff"
                    ink="#b8c8e7"
                    size={132}
                    sweep={286}
                    thickness={5}
                    speed={48}
                    cometReach={132}
                    cometWidth={5}
                    disabled
                    className="hero-preloader-dial shrink-0"
                  />
                </div>
                <p className="max-w-32 text-[10px] font-semibold uppercase leading-5 tracking-[0.16em] text-muted-foreground sm:max-w-none sm:text-xs lg:text-center">
                  Preparing your experience
                </p>
              </div>
            </div>

            <div aria-hidden="true" className="mt-10 h-[3px] overflow-hidden rounded-full bg-primary/10 sm:mt-14">
              <span
                className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${displayProgress}%` }}
              />
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* 2. Hero Content: Top + Bottom split on Mobile to showcase central 3D visual; Left-anchored stack on Desktop */}
      <Container
        fluid
        className="relative z-10 w-full flex-1 md:flex-none flex flex-col px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20 max-w-[1800px] mx-auto"
      >
        <div className="relative w-full max-w-lg lg:max-w-[530px] xl:max-w-[570px] 2xl:max-w-[610px] flex-1 md:flex-none flex flex-col justify-between md:justify-start text-left md:space-y-6 2xl:space-y-7">
          {/* Top Block: Eyebrow + Headline + Supporting Copy */}
          <div className="space-y-3 sm:space-y-5 2xl:space-y-6">
            {/* Eyebrow Badge */}
            <div className="hero-eyebrow hero-entry-content inline-flex items-center gap-2 px-3 sm:px-3.5 2xl:px-4 py-1 sm:py-1.5 2xl:py-2 rounded-full border border-primary/25 bg-white/90 shadow-xs backdrop-blur-md">
              <ShieldCheck className="size-3.5 sm:size-4 2xl:size-4.5 text-primary" />
              <span className="text-[11px] sm:text-xs 2xl:text-sm font-bold tracking-wider text-primary uppercase">
                SAP Certified Partner
              </span>
            </div>

            {/* Headline (Balanced 3-line editorial layout with clean overflow masks) */}
            <h1
              id="hero-heading"
              className="hero-entry-content hero-heading hero-heading-shadow text-[28px] sm:text-4xl md:text-[38px] lg:text-[42px] xl:text-[46px] 2xl:text-[52px] font-extrabold text-ink tracking-tight leading-[1.12] 2xl:leading-[1.1]"
            >
              <span className="hero-title-line-mask">
                <span className="hero-title-line">Enterprise-Grade</span>
              </span>
              <span className="hero-title-line-mask">
                <span className="hero-title-line">SAP Hosting</span>
              </span>
              <span className="hero-title-line-mask hero-title-line-mask--last">
                <span className="hero-title-line">
                  for a{" "}
                  <span className="text-primary font-extrabold sm:whitespace-nowrap">
                    Smarter Business
                  </span>
                </span>
              </span>
            </h1>

            {/* Supporting Copy */}
            <p className="hero-copy hero-entry-content hero-copy-shadow text-xs sm:text-base lg:text-[17px] text-body leading-relaxed max-w-md sm:max-w-lg xl:max-w-xl">
              Secure, high-performance SAP environments with managed services and remote access — built for performance, security and scale.
            </p>
          </div>

          {/* Mobile Showcase Spacer: keeps the middle visual artwork clearly visible on phones */}
          <div className="md:hidden min-h-[180px] flex-1 pointer-events-none" aria-hidden="true" />

          {/* Bottom Block: Action Triggers + Metrics Pill */}
          <div className="space-y-3 sm:space-y-5 pt-2 md:pt-0">
            {/* Action Triggers */}
            <div className="hero-cta hero-entry-content flex flex-wrap items-center gap-2.5 sm:gap-3.5 pt-1 2xl:pt-2">
              <span className="hero-cta-item">
                <Button
                  size="lg"
                  className="gap-2 rounded-full px-5 sm:px-7 2xl:px-8 bg-primary text-white hover:bg-primary/90 shadow-card text-xs sm:text-sm 2xl:text-base h-10 sm:h-12 2xl:h-14 font-bold transition-all hover:scale-[1.02] active:scale-[0.98]"
                  render={<Link href="/solutions" />}
                >
                  <span>Explore Solutions</span>
                  <ArrowUpRight className="size-3.5 sm:size-4 2xl:size-4.5" />
                </Button>
              </span>

              <span className="hero-cta-item">
                <Button
                  variant="outline"
                  size="lg"
                  className="gap-2 sm:gap-2.5 rounded-full px-4 sm:px-6 2xl:px-7 border-white/90 bg-white/90 hover:bg-white text-ink hover:text-deep-blue text-xs sm:text-sm 2xl:text-base h-10 sm:h-12 2xl:h-14 shadow-xs backdrop-blur-md group font-semibold"
                  render={<Link href="/about" />}
                >
                  <span className="size-6 sm:size-7 2xl:size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center transition-transform group-hover:scale-110">
                    <Play className="size-3 sm:size-3.5 2xl:size-4 fill-current ml-0.5" />
                  </span>
                  <span>Watch Overview</span>
                </Button>
              </span>
            </div>

            {/* Frosted Floating Metrics Pill Card */}
            <div className="pt-1 2xl:pt-2">
              <div className="hero-metrics-pill hero-entry-content p-2.5 sm:p-3.5 2xl:p-4 rounded-2xl bg-white/92 border border-white/95 shadow-card backdrop-blur-md inline-flex flex-wrap items-center gap-3.5 sm:gap-6 2xl:gap-8">
                {/* Metric 1: Uptime SLA */}
                <div className="flex items-center gap-2 2xl:gap-2.5">
                  <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Zap className="size-3.5 sm:size-4 2xl:size-4.5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">
                      <span data-count-target="99.9" data-count-decimals="1" data-count-suffix="%">
                        99.9%
                      </span>
                    </p>
                    <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">
                      Uptime SLA
                    </p>
                  </div>
                </div>

                <div className="h-6 2xl:h-7 w-px bg-border/70 hidden sm:block" />

                {/* Metric 2: SAP Solutions */}
                <div className="flex items-center gap-2 2xl:gap-2.5">
                  <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Layers className="size-3.5 sm:size-4 2xl:size-4.5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">
                      <span data-count-target="50" data-count-suffix="+">
                        50+
                      </span>
                    </p>
                    <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">
                      SAP Solutions
                    </p>
                  </div>
                </div>

                <div className="h-6 2xl:h-7 w-px bg-border/70 hidden sm:block" />

                {/* Metric 3: Happy Clients */}
                <div className="flex items-center gap-2 2xl:gap-2.5">
                  <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Users className="size-3.5 sm:size-4 2xl:size-4.5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">
                      <span data-count-target="1000" data-count-suffix="+">
                        1000+
                      </span>
                    </p>
                    <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">
                      Happy Clients
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
