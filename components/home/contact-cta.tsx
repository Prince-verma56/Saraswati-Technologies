import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight, Sparkles } from "lucide-react"

/**
 * High-impact pre-footer Conversion CTA Banner.
 *
 * Features the full-bleed panoramic mountain visual spanning the entire container width,
 * paired with a subtle directional frosted-glass (glassmorphism) wash on the left to ensure
 * pristine headline legibility while letting the full mountain horizon shine through.
 */
export function ContactCta() {
  return (
    <section className="w-full py-12 sm:py-16 md:py-20" aria-labelledby="cta-heading">
      <Container>
        <div data-motion="mediaReveal" className="relative rounded-3xl overflow-hidden border border-border/80 shadow-elevated min-h-[220px] sm:min-h-[240px] lg:min-h-[260px] flex items-center">
          {/* ── 1. Full-Bleed Panoramic Mountain Background ─────────────────── */}
          <div className="absolute inset-0 z-0 w-full h-full select-none pointer-events-none">
            <Image
              src="/images/cta/cta-mountains.png"
              alt="Majestic snow-capped mountain range horizon — Scaling enterprise SAP infrastructure"
              fill
              priority={false}
              sizes="(max-width: 1400px) 100vw, 1400px"
              className="object-cover object-[center_35%] transform-gpu"
            />
          </div>

          {/* ── 2. Subtle Global Atmosphere & Left Glassmorphism Blur Wash ──── */}
          {/* Ambient soft tint over whole image to harmonize with theme */}
          <div className="absolute inset-0 z-[1] bg-gradient-to-r from-white/35 via-transparent to-transparent pointer-events-none" />

          {/* Frosted glass wash focused behind editorial text */}
          <div
            className="absolute inset-y-0 left-0 w-full sm:w-[75%] md:w-[65%] lg:w-[58%] z-[2] pointer-events-none"
            style={{
              background:
                "linear-gradient(to right, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.68) 55%, rgba(255, 255, 255, 0.25) 85%, transparent 100%)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              maskImage:
                "linear-gradient(to right, black 0%, black 75%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to right, black 0%, black 75%, transparent 100%)",
            }}
          />

          {/* ── 3. High-Contrast Content Layer ──────────────────────────────── */}
          <div className="relative z-10 w-full px-6 sm:px-10 md:px-12 lg:px-14 py-8 sm:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-8">
            {/* Left: Editorial Text Block */}
            <div className="max-w-xl space-y-3 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-primary/20 shadow-2xs backdrop-blur-md">
                <Sparkles className="size-3.5 text-primary" />
                <span className="text-[11px] font-bold tracking-wider text-primary uppercase">
                  Accelerate Enterprise Scale
                </span>
              </div>

              <h2
                data-motion="textLineReveal"
                id="cta-heading"
                className="text-2xl sm:text-3xl md:text-[2rem] lg:text-[2.25rem] font-extrabold text-ink tracking-tight leading-[1.15]"
                style={{
                  textShadow: "0 2px 12px rgba(255, 255, 255, 0.9)",
                }}
              >
                Ready to Transform Your SAP Journey?
              </h2>

              <p
                className="text-xs sm:text-sm md:text-[15px] text-body leading-relaxed max-w-md sm:max-w-lg font-medium"
                style={{
                  textShadow: "0 1px 8px rgba(255, 255, 255, 0.95)",
                }}
              >
                Let&apos;s build a secure, scalable and high-performing SAP environment tailored for your business workloads.
              </p>
            </div>

            {/* Right: High-Contrast CTA Action */}
            <div className="flex items-center gap-3 shrink-0">
              <Button
                size="lg"
                className="motion-sheen gap-2.5 rounded-full px-8 bg-ink hover:bg-primary text-white text-sm shadow-card h-12 font-bold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] group"
                render={<Link href="/contact" />}
              >
                <span>Get a Quote</span>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
