import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import { SolutionArchitectureDiagram } from "@/components/solutions/solution-architecture-diagram"
import { WordRotate } from "@/components/magicui/word-rotate"

export function SolutionsHero() {
  return (
    <section className="border-b border-border/70 bg-background py-12 sm:py-16 lg:py-20">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="lg:col-span-8">
            <div className="mb-5 flex items-center gap-3">
              <span className="size-2 rounded-sm bg-primary" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Enterprise SAP Infrastructure
              </span>
            </div>
            <h1
              data-motion="wordReveal"
              className="max-w-[18ch] text-[clamp(3.1rem,6.7vw,6.4rem)] font-semibold leading-[0.94] tracking-[-0.055em] text-ink"
            >
              <span className="sr-only">
                Architected for Mission-Critical SAP Stability &amp; High Performance
              </span>
              <span aria-hidden="true">
                <span className="word-reveal-mask"><span className="word-reveal-word">Architected</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">for</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">Mission-Critical</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">SAP</span></span>{" "}
                <span className="word-reveal-mask">
                  <span className="word-reveal-word">
                    <WordRotate
                      words={["Stability", "Security"]}
                      duration={4800}
                      ariaLabel="Stability"
                    />
                  </span>
                </span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">&amp;</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">High</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">Performance</span></span>
              </span>
            </h1>
          </div>

          <aside data-motion="softReveal" className="max-w-md border-l-2 border-primary/25 pl-4 lg:col-span-4 lg:justify-self-end">
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              From managed cloud hosting on tier-1 cloud providers to dedicated bare-metal on-premises servers, Saraswati Technologies delivers engineered SAP environments backed by 24x7 technical Basis administration and proactive SLA monitoring.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button
                size="lg"
                className="gap-2 text-xs font-bold sm:text-sm"
                render={<Link href="/contact" />}
              >
                Consult an Architect
                <ArrowRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="text-xs font-semibold sm:text-sm"
                render={<Link href="/products" />}
              >
                Explore 50+ Systems
              </Button>
            </div>
          </aside>
        </div>

        <div className="mt-10 grid gap-8 border-t border-border/60 pt-6 lg:mt-12 lg:grid-cols-12 lg:items-center">
          <div data-motion="staggerReveal" className="grid grid-cols-2 gap-x-5 gap-y-5 text-xs sm:grid-cols-4 lg:col-span-7">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold uppercase text-muted-foreground">Target Uptime</span>
              <p className="text-base font-bold text-ink">99.9% SLA</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold uppercase text-muted-foreground">NOC Operations</span>
              <p className="text-base font-bold text-ink">24x7x365</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold uppercase text-muted-foreground">Provisioning</span>
              <p className="text-base font-bold text-ink">24–48 Hours</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold uppercase text-muted-foreground">Licensing Policy</span>
              <p className="text-base font-bold text-ink">SAP NCL Standard</p>
            </div>
          </div>
          <div
            data-motion="architectureReveal"
            className="relative isolate mx-auto w-full max-w-[640px] overflow-hidden rounded-[24px] border border-border/70 bg-surface-soft/50 p-2 shadow-xs lg:col-span-5"
          >
            <SolutionArchitectureDiagram />
          </div>
        </div>
      </Container>
    </section>
  )
}
