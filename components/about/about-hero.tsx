import * as React from "react"
import { Container } from "@/components/layout/container"

export function AboutHero() {
  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-gradient-to-b from-surface-soft/80 via-background to-background border-b border-border/70 overflow-hidden">
      <div className="absolute top-0 right-1/4 -z-10 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />

      <Container>
        <div className="max-w-3xl space-y-5 text-left">
          <div className="inline-flex items-center gap-2">
            <span className="w-5 h-0.5 bg-primary rounded-full" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              About Saraswati Technologies
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink tracking-tight leading-[1.12]">
            Dedicated SAP Infrastructure Engineers Since 2015
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            Headquartered in Sri Ganganagar, Rajasthan, Saraswati Technologies delivers enterprise SAP hosting, remote server access, and round-the-clock technical Basis administration for organizations across India and worldwide.
          </p>

          {/* Key Facts Pill Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-border/60 text-xs">
            <div className="p-3 rounded-2xl bg-white border border-border/70 shadow-2xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase block">Founded</span>
              <p className="text-lg font-extrabold text-ink mt-0.5">2015</p>
              <span className="text-[10px] text-muted-foreground">10+ Years in SAP</span>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-border/70 shadow-2xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase block">SAP Relationship</span>
              <p className="text-lg font-extrabold text-primary mt-0.5">Partner</p>
              <span className="text-[10px] text-muted-foreground">PE Service Partner 2021</span>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-border/70 shadow-2xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase block">Operations</span>
              <p className="text-lg font-extrabold text-ink mt-0.5">24x7x365</p>
              <span className="text-[10px] text-muted-foreground">NOC Facility in Rajasthan</span>
            </div>
            <div className="p-3 rounded-2xl bg-white border border-border/70 shadow-2xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase block">Environments</span>
              <p className="text-lg font-extrabold text-ink mt-0.5">500+</p>
              <span className="text-[10px] text-muted-foreground">Hosted Deployments</span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
