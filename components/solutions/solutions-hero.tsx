import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export function SolutionsHero() {
  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-gradient-to-b from-surface-soft/80 via-background to-background border-b border-border/70 overflow-hidden">
      {/* Subtle Background Glows */}
      <div className="absolute top-0 right-1/4 -z-10 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/10 -z-10 size-80 rounded-full bg-blue-400/5 blur-3xl pointer-events-none" />

      <Container>
        <div className="max-w-3xl space-y-5 text-left">
          <div className="inline-flex items-center gap-2">
            <span className="w-5 h-0.5 bg-primary rounded-full" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Enterprise SAP Infrastructure
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink tracking-tight leading-[1.12]">
            Architected for Mission-Critical SAP Stability & High Performance
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            From managed cloud hosting on tier-1 cloud providers to dedicated bare-metal on-premises servers, Saraswati Technologies delivers engineered SAP environments backed by 24x7 technical Basis administration and proactive SLA monitoring.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              size="lg"
              className="text-xs sm:text-sm font-bold gap-2"
              render={<Link href="/contact" />}
            >
              Consult an Architect
              <ArrowRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="text-xs sm:text-sm font-semibold"
              render={<Link href="/products" />}
            >
              Explore 50+ Systems
            </Button>
          </div>

          {/* Quick Metrics Strip */}
          <div className="pt-6 border-t border-border/60 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Target Uptime</span>
              <p className="text-base font-bold text-ink">99.9% SLA</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">NOC Operations</span>
              <p className="text-base font-bold text-ink">24x7x365</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Provisioning</span>
              <p className="text-base font-bold text-ink">24–48 Hours</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase">Licensing Policy</span>
              <p className="text-base font-bold text-ink">SAP NCL Standard</p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
