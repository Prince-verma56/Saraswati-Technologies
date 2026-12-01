"use client"

import * as React from "react"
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
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export function HomeHero() {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()

  // ─── Entrance animation timeline ───────────────────────────────────────
  useGSAP(
    () => {
      if (prefersReducedMotion) return

      const headerEl = document.getElementById("site-header")
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } })

      // Step 1: Navbar slides down and fades in synchronously
      if (headerEl) {
        tl.fromTo(
          headerEl,
          { y: -24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.85, ease: "power3.out", clearProps: "transform" }
        )
      }

      // Step 2: Full-bleed image cinematic blur reveal
      tl.fromTo(
        ".hero-image-reveal",
        { filter: "blur(26px)", scale: 1.06, opacity: 0 },
        { filter: "blur(0px)", scale: 1, opacity: 1, duration: 1.35, ease: "power2.out" },
        headerEl ? "-=0.5" : 0
      )

      // Step 3: Content staggered blur-up
      tl.fromTo(
        ".hero-fade",
        { opacity: 0, y: 26, filter: "blur(6px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.85, stagger: 0.12, ease: "power3.out" },
        "-=0.75"
      )

      // Step 4: Metrics pill springs up
      tl.fromTo(
        ".hero-metrics-pill",
        { opacity: 0, y: 20, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.75, ease: "back.out(1.2)" },
        "-=0.35"
      )
    },
    { scope: containerRef, dependencies: [prefersReducedMotion] }
  )

  // ─── Scroll-driven clip-path polygon mask reveal (Zentry-style) ────────
  useGSAP(
    () => {
      if (prefersReducedMotion) return

      const frame = document.getElementById("hero-frame")
      if (!frame) return

      // Start: full rectangle (100% coverage) — hero sits flush, edge-to-edge.
      // As user scrolls down, the section clips into a cinematic inward polygon
      // with rounded bottom border-radius — matching the Zentry scroll reveal pattern.
      // Trigger starts immediately when the top of the hero touches the top of the
      // viewport (i.e. user just begins scrolling) and ends when the section fully
      // leaves the viewport upward.
      gsap.set(frame, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        borderRadius: "0px",
        willChange: "clip-path, border-radius",
      })

      gsap.to(frame, {
        clipPath: "polygon(5% 0%, 95% 0%, 92% 90%, 8% 96%)",
        borderRadius: "0px 0px 2.5rem 2.5rem",
        ease: "none",
        scrollTrigger: {
          trigger: frame,
          start: "top top",
          end: "bottom top",
          scrub: 1.2,
        },
      })
    },
    { dependencies: [prefersReducedMotion] }
  )

  return (
    <section
      id="hero-frame"
      ref={containerRef}
      className="relative isolate w-full min-h-screen pt-20 sm:pt-24 lg:pt-28 pb-12 sm:pb-16 lg:pb-20 flex items-center"
      aria-labelledby="hero-heading"
    >
      {/* 1. Full-Bleed Panoramic Background Image with Cinematic Blur Reveal */}
      <div className="hero-image-reveal absolute inset-0 z-0 w-full h-full pointer-events-none select-none overflow-hidden">
        <Image
          src="/images/hero/futuristic-sap-cloud-infrastructure-hub.png"
          alt="Futuristic SAP Cloud Infrastructure Hub — Enterprise Cloud Hosting Environment"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[80%_center] md:object-[82%_center] lg:object-[85%_center] xl:object-[86%_center] 2xl:object-[87%_center] transform-gpu"
        />

        {/* Minimal low-opacity glassmorphism wash: softly frosted, highly transparent so the 3D visual image is clearly visible underneath */}
        <div
          className="absolute inset-y-0 left-0 w-full sm:w-[62%] md:w-[56%] lg:w-[52%] xl:w-[48%] 2xl:w-[45%] pointer-events-none"
          style={{
            background:
              "linear-gradient(to right, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0.22) 50%, rgba(255, 255, 255, 0.05) 80%, transparent 100%)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            maskImage:
              "linear-gradient(to right, black 0%, black 65%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, black 0%, black 65%, transparent 100%)",
          }}
        />
      </div>

      {/* 2. Left Editorial Content (Left-anchored & balanced responsive scaling for laptops and monitors) */}
      <Container fluid className="relative z-10 w-full px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20 max-w-[1800px] mx-auto">
        <div className="relative w-full max-w-lg lg:max-w-[480px] xl:max-w-[520px] 2xl:max-w-[560px] text-left space-y-5 sm:space-y-6 2xl:space-y-7">
          {/* Eyebrow Badge */}
          <div className="hero-fade inline-flex items-center gap-2 px-3 sm:px-3.5 2xl:px-4 py-1.5 2xl:py-2 rounded-full border border-primary/25 bg-white/90 shadow-xs backdrop-blur-md">
            <ShieldCheck className="size-3.5 sm:size-4 2xl:size-4.5 text-primary" />
            <span className="text-xs 2xl:text-sm font-bold tracking-wider text-primary uppercase">
              SAP Certified Partner
            </span>
          </div>

          {/* Headline (Balanced 3-line editorial layout with crisp text contrast over glassmorphism) */}
          <h1
            id="hero-heading"
            className="hero-fade text-3xl sm:text-4xl md:text-[38px] lg:text-[42px] xl:text-[46px] 2xl:text-[52px] font-extrabold text-ink tracking-tight leading-[1.12] 2xl:leading-[1.1]"
            style={{
              textShadow:
                "0 2px 10px rgba(255, 255, 255, 0.85), 0 0 24px rgba(255, 255, 255, 0.6)",
            }}
          >
            <span>Enterprise-Grade</span>
            <br />
            <span>SAP Hosting</span>
            <br />
            <span className="text-ink">for a </span>
            <span className="text-primary font-extrabold whitespace-nowrap">Smarter Business</span>
          </h1>

          {/* Supporting Copy */}
          <p
            className="hero-fade text-sm sm:text-base lg:text-[17px] text-body leading-relaxed max-w-lg xl:max-w-xl"
            style={{
              textShadow: "0 1px 8px rgba(255, 255, 255, 0.9)",
            }}
          >
            Secure, high-performance SAP environments with managed services and remote access — built for performance, security and scale.
          </p>

          {/* Action Triggers */}
          <div className="hero-fade flex flex-wrap items-center gap-3.5 pt-1 2xl:pt-2">
            <Button
              size="lg"
              className="gap-2 rounded-full px-6 sm:px-7 2xl:px-8 bg-primary text-white hover:bg-primary/90 shadow-card text-sm 2xl:text-base h-11 sm:h-12 2xl:h-14 font-bold transition-all hover:scale-[1.02] active:scale-[0.98]"
              render={<Link href="/solutions" />}
            >
              <span>Explore Solutions</span>
              <ArrowUpRight className="size-4 2xl:size-4.5" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="gap-2.5 rounded-full px-5 sm:px-6 2xl:px-7 border-white/90 bg-white/90 hover:bg-white text-ink hover:text-primary text-sm 2xl:text-base h-11 sm:h-12 2xl:h-14 shadow-xs backdrop-blur-md group font-semibold"
              render={<Link href="/about" />}
            >
              <span className="size-7 2xl:size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center transition-transform group-hover:scale-110">
                <Play className="size-3.5 2xl:size-4 fill-current ml-0.5" />
              </span>
              <span>Watch Overview</span>
            </Button>
          </div>

          {/* Frosted Floating Metrics Pill Card (Responsive sizing) */}
          <div className="pt-2 2xl:pt-3">
            <div className="hero-metrics-pill p-2.5 sm:p-3.5 2xl:p-4 rounded-2xl bg-white/90 border border-white/95 shadow-card backdrop-blur-md inline-flex flex-wrap items-center gap-4 sm:gap-6 2xl:gap-8">
              {/* Metric 1: Uptime SLA */}
              <div className="flex items-center gap-2 2xl:gap-2.5">
                <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Zap className="size-3.5 sm:size-4 2xl:size-4.5" />
                </div>
                <div className="text-left">
                  <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">99.9%</p>
                  <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">Uptime SLA</p>
                </div>
              </div>

              <div className="h-6 2xl:h-7 w-px bg-border/70 hidden sm:block" />

              {/* Metric 2: SAP Solutions */}
              <div className="flex items-center gap-2 2xl:gap-2.5">
                <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Layers className="size-3.5 sm:size-4 2xl:size-4.5" />
                </div>
                <div className="text-left">
                  <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">50+</p>
                  <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">SAP Solutions</p>
                </div>
              </div>

              <div className="h-6 2xl:h-7 w-px bg-border/70 hidden sm:block" />

              {/* Metric 3: Happy Clients */}
              <div className="flex items-center gap-2 2xl:gap-2.5">
                <div className="size-7 sm:size-8 2xl:size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Users className="size-3.5 sm:size-4 2xl:size-4.5" />
                </div>
                <div className="text-left">
                  <p className="text-xs sm:text-sm 2xl:text-base font-extrabold text-ink leading-tight">1000+</p>
                  <p className="text-[10px] sm:text-[11px] 2xl:text-xs font-medium text-muted-foreground">Happy Clients</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
