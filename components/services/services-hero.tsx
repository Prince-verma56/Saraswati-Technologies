import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import { WordRotate } from "@/components/magicui/word-rotate"

export function ServicesHero() {
  return (
    <section className="border-b border-border/70 bg-background py-12 sm:py-16 lg:py-20">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-8">
            <div className="mb-5 flex items-center gap-3">
              <span className="size-2 rounded-sm bg-primary" aria-hidden="true" />
              <WordRotate
                words={[
                  "Technical Basis Services",
                  "24×7 Basis Administration",
                  "Managed SAP Support",
                ]}
                duration={4200}
                ariaLabel="Technical Basis Services"
                className="text-xs font-bold uppercase tracking-[0.16em] text-primary"
              />
            </div>

            <h1
              data-motion="textLineReveal"
              className="max-w-[18ch] text-[clamp(3.25rem,7vw,6.75rem)] font-semibold leading-[0.94] tracking-[-0.055em] text-ink"
            >
              Reliable SAP Managed Services &amp; 24x7 Basis Administration
            </h1>
          </div>

          <aside data-motion="softReveal" className="max-w-md pb-1 lg:col-span-4 lg:justify-self-end lg:pb-2">
            <p className="border-l-2 border-primary/30 pl-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Proactive infrastructure administration, continuous system telemetry, database health optimization, and kernel patch management—delivered by seasoned SAP engineers operating 24x7x365.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button
                size="lg"
                className="gap-2 text-xs font-bold sm:text-sm"
                render={<Link href="/contact" />}
              >
                Request Support Consultation
                <ArrowRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="text-xs font-semibold sm:text-sm"
                render={<Link href="/solutions" />}
              >
                View Infrastructure Blueprints
              </Button>
            </div>
          </aside>
        </div>

        <div data-motion="staggerReveal" className="mt-10 grid grid-cols-2 gap-x-5 gap-y-5 border-t border-border/60 pt-6 text-xs sm:grid-cols-4 lg:mt-12">
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase text-muted-foreground">Response Window</span>
            <p className="text-base font-bold text-ink">&lt; 30 Mins (P1)</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase text-muted-foreground">Support Coverage</span>
            <p className="text-base font-bold text-ink">24x7x365 NOC</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase text-muted-foreground">SAP Experience</span>
            <p className="text-base font-bold text-ink">Since 2015</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase text-muted-foreground">Scope Boundary</span>
            <p className="text-base font-bold text-ink">Strictly Basis</p>
          </div>
        </div>
      </Container>
    </section>
  )
}
