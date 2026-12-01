import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export function ServicesHero() {
  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-gradient-to-b from-surface-soft/80 via-background to-background border-b border-border/70 overflow-hidden">
      {/* Soft Glow */}
      <div className="absolute top-0 left-1/3 -z-10 size-96 rounded-full bg-blue-500/5 blur-3xl pointer-events-none" />

      <Container>
        <div className="max-w-3xl space-y-5 text-left">
          <div className="inline-flex items-center gap-2">
            <span className="w-5 h-0.5 bg-primary rounded-full" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Technical Basis Services
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink tracking-tight leading-[1.12]">
            Reliable SAP Managed Services & 24x7 Basis Administration
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            Proactive infrastructure administration, continuous system telemetry, database health optimization, and kernel patch management—delivered by seasoned SAP engineers operating 24x7x365.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              size="lg"
              className="text-xs sm:text-sm font-bold gap-2"
              render={<Link href="/contact" />}
            >
              Request Support Consultation
              <ArrowRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="text-xs sm:text-sm font-semibold"
              render={<Link href="/solutions" />}
            >
              View Infrastructure Blueprints
            </Button>
          </div>

          <div className="pt-6 border-t border-border/60 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Response Window</span>
              <p className="text-base font-bold text-ink">&lt; 30 Mins (P1)</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Support Coverage</span>
              <p className="text-base font-bold text-ink">24x7x365 NOC</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">SAP Experience</span>
              <p className="text-base font-bold text-ink">Since 2015</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Scope Boundary</span>
              <p className="text-base font-bold text-ink">Strictly Basis</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
