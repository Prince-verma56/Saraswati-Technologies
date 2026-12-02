import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { SolutionArchitectureDiagram } from "@/components/solutions/solution-architecture-diagram"
import { WordRotate } from "@/components/magicui/word-rotate"

/** Facts stated on the company's own site (brain/01-source-audit). No SLA or provisioning promises. */
const FACTS = [
  { value: "Since 2015", label: "SAP hosting and server access" },
  { value: "24×7×365", label: "Technical Basis support" },
  { value: "Cloud + On-prem", label: "Deployment models" },
  { value: "SAP NCL", label: "Licensing guidelines followed" },
]

const HEADLINE_WORDS = ["Architected", "for", "Mission-Critical", "SAP"]

export function SolutionsHero() {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-brand-mist/80 to-background pb-14 pt-14 sm:pt-16 lg:pb-16 lg:pt-20">
      <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-60" />
      <Container className="relative">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="text-eyebrow mb-5 flex items-center gap-3 text-primary">
              <span data-motion="softReveal">Enterprise SAP infrastructure</span>
            </p>
            <h1 data-motion="wordReveal" className="max-w-[20ch] text-[clamp(2.15rem,1.3rem+2.35vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.045em] text-ink text-balance">
              <span className="sr-only">Architected for Mission-Critical SAP Stability &amp; High Performance</span>
              <span aria-hidden="true">
                {HEADLINE_WORDS.map((word) => (
                  <span key={word}>
                    <span className="word-reveal-mask"><span className="word-reveal-word">{word}</span></span>{" "}
                  </span>
                ))}
                <span className="word-reveal-mask">
                  <span className="word-reveal-word text-primary">
                    <WordRotate words={["Stability", "Security"]} duration={4800} ariaLabel="Stability" />
                  </span>
                </span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">&amp;</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">High</span></span>{" "}
                <span className="word-reveal-mask"><span className="word-reveal-word">Performance</span></span>
              </span>
            </h1>
            <p data-motion="softReveal" data-motion-delay="0.2" className="text-lead mt-6 max-w-lg text-body">
              Managed SAP hosting on cloud infrastructure or dedicated on-premises servers, with secure remote access, backups and round-the-clock Basis administration around every landscape.
            </p>
            <div data-motion="softReveal" data-motion-delay="0.3" className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="group h-12 gap-2 rounded-full bg-ink px-7 text-sm font-bold text-white hover:bg-primary"
                render={<Link href="/contact" />}
              >
                Consult an architect
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 gap-2 rounded-full border-border bg-white px-6 text-sm font-semibold hover:border-primary/40 hover:text-primary"
                render={<Link href="/products" />}
              >
                Explore SAP systems
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Visual: infrastructure render with the live architecture map docked over it */}
          <div className="relative sm:mb-12 lg:col-span-6">
            <div data-motion="clipReveal" className="relative aspect-[16/11] overflow-hidden rounded-[2rem] bg-brand-mist shadow-float">
              <Image
                src="/images/hero/futuristic-sap-cloud-infrastructure-hub.png"
                alt="Illustration of SAP hosting with remote access, security, managed hosting and support around a server platform"
                fill
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 56vw"
                className="object-cover object-[68%_center]"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-tr from-white/30 via-transparent to-transparent" />
            </div>
            <figure
              data-motion="slideIn"
              data-motion-from="left"
              data-motion-delay="0.35"
              className="hero-glass relative z-10 mx-auto -mt-16 w-[92%] rounded-[1.5rem] p-2 sm:absolute sm:-bottom-10 sm:-left-8 sm:mt-0 sm:w-[min(25rem,58%)]"
            >
              <SolutionArchitectureDiagram />
              <figcaption className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                How a hosted landscape fits together
              </figcaption>
            </figure>
          </div>
        </div>

        <dl data-motion="staggerReveal" className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 sm:mt-20 lg:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label} className="flex flex-col-reverse gap-1 bg-white px-5 py-5">
              <dt className="text-xs text-body/80">{fact.label}</dt>
              <dd className="text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}
