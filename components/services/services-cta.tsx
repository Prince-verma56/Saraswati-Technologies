import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight, Phone } from "lucide-react"

export function ServicesCta() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="rounded-3xl border border-border/80 bg-surface-soft/60 p-8 sm:p-12 text-center max-w-3xl mx-auto space-y-5">
          <span className="text-xs font-bold tracking-widest text-primary uppercase">
            24x7 Basis Escalation Desk
          </span>

          <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Need Expert SAP Infrastructure Support?
          </h2>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Discuss your system performance bottlenecks, patch schedules, or cloud migration roadmap with our engineering team today.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              className="text-xs sm:text-sm font-bold gap-2"
              render={<Link href="/contact" />}
            >
              <span>Schedule Technical Consultation</span>
              <ArrowRight className="size-4" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="text-xs sm:text-sm font-semibold gap-2"
              render={<a href="tel:+917014621884" />}
            >
              <Phone className="size-4 text-primary" />
              <span>+91-701-462-1884</span>
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
