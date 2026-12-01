import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export function ReviewsHero() {
  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-gradient-to-b from-surface-soft/80 via-background to-background border-b border-border/70 overflow-hidden">
      <Container>
        <div className="max-w-3xl space-y-5 text-left">
          <div className="inline-flex items-center gap-2">
            <span className="w-5 h-0.5 bg-primary rounded-full" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Client Testimonials & Feedback
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink tracking-tight leading-[1.12]">
            Trusted by Enterprise Leaders Worldwide
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            Real feedback from enterprise directors, consulting founders, and SAP practice heads who rely on Saraswati Technologies for high-uptime server access, 24x7 Basis administration, and disaster recovery.
          </p>

          <div className="pt-4 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="text-xs sm:text-sm font-bold gap-2"
              render={<Link href="/contact" />}
            >
              <span>Work With Our Team</span>
              <ArrowRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="text-xs sm:text-sm font-semibold"
              render={<Link href="/solutions" />}
            >
              Explore Solutions
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
