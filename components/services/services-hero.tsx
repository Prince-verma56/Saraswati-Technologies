import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { servicesPage } from "@/lib/cms/pages/site-pages"

type ServicesHeroContent = PageContent<typeof servicesPage>["sections"]["hero"]["data"]
const DEFAULTS = defaultPageContent(servicesPage).sections.hero.data

/** Facts stated on the company's own site (brain/01-source-audit). No SLAs or response-time claims. */
const FACTS = [
  { value: "Since 2015", label: "Providing SAP hosting services" },
  { value: "24×7×365", label: "Technical support availability" },
  { value: "Cloud + On-prem", label: "Hosting models supported" },
  { value: "Basis scope", label: "Technical, not functional, support" },
]

/** Masthead copy from Page Content › Services › Masthead. */
export function ServicesHero({ content = DEFAULTS }: { content?: ServicesHeroContent } = {}) {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-brand-mist/80 to-background pb-14 pt-14 sm:pt-16 lg:pb-16 lg:pt-20">
      <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-60" />
      <Container className="relative">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <p className="text-eyebrow mb-5 flex items-center gap-2.5 text-primary">
              {content.eyebrow}
            </p>
            <h1 data-motion="lines" className="text-masthead max-w-[17ch] text-ink">
              {content.heading}
            </h1>
            <p data-motion="softReveal" className="text-lead mt-6 max-w-xl text-body">
              {content.description}
            </p>
            <div data-motion="softReveal" className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="group h-12 gap-2 rounded-full bg-ink px-7 text-sm font-bold text-white hover:bg-primary"
                render={<Link href={content.ctaHref} />}
              >
                {content.ctaLabel}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 gap-2 rounded-full border-border bg-white px-6 text-sm font-semibold hover:border-primary/40 hover:text-primary"
                render={<Link href="/solutions" />}
              >
                Hosting solutions
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <div data-motion="clipReveal" className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-float">
              <Image
                src="/images/experience/monitoring-operations.webp"
                alt="Engineer reviewing infrastructure monitoring dashboards"
                fill
                loading="eager"
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/50 to-transparent" />
            </div>
            <div className="hero-glass absolute -bottom-5 left-4 right-4 flex items-center gap-3 rounded-2xl px-4 py-3 sm:left-6 sm:right-auto">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
              </span>
              <span className="text-sm font-semibold text-ink">Support desk available 24×7×365</span>
            </div>
          </div>
        </div>

        <dl data-motion="staggerReveal" className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 lg:grid-cols-4">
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
