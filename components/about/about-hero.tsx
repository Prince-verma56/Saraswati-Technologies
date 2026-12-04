import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, Phone } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { aboutPage } from "@/lib/cms/pages/site-pages"
import { cn } from "@/lib/utils"

type AboutHeroContent = PageContent<typeof aboutPage>["sections"]["hero"]["data"]

const DEFAULTS = defaultPageContent(aboutPage).sections.hero.data

/**
 * Editorial opening for /about: a wide masthead whose left column carries the
 * heading, the introduction and two actions, while the right column holds one
 * substantial architectural render with the verified key facts resting on its
 * lower edge as glass plates. Copy and facts come from Page Content › About ›
 * Introduction, so nothing here is hard-coded editorial text.
 */
export function AboutHero({ content = DEFAULTS }: { content?: AboutHeroContent } = {}) {
  return (
    <section className="atmo-about relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-surface-soft/80 via-background to-background pb-16 pt-10 sm:pb-24 sm:pt-14">
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 size-[34rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.1),transparent)]" />
      <span aria-hidden="true" className="pointer-events-none absolute -left-32 top-1/3 -z-10 size-[28rem] rounded-full bg-[radial-gradient(closest-side,rgba(115,86,245,0.08),transparent)]" />

      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Editorial column */}
          <div className="lg:col-span-5">
            <p data-motion="softReveal" className="text-eyebrow text-primary">
              {content.eyebrow}
            </p>

            <h1 data-motion="lines" data-motion-delay="0.1" className="text-masthead mt-5 text-ink">
              {content.heading}
            </h1>

            <p data-motion="softReveal" data-motion-delay="0.25" className="text-lead mt-6 max-w-xl text-body">
              {content.description}
            </p>

            <div data-motion="softReveal" data-motion-delay="0.35" className="mt-8 flex flex-wrap items-center gap-3">
              <Button className="h-11 gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-primary" render={<Link href="/contact" />}>
                Talk to our Basis team
                <ArrowUpRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="h-11 gap-2 rounded-full border-ink/15 px-6 text-sm font-semibold text-ink hover:border-primary/40 hover:text-primary"
                render={<Link href="/services" />}
              >
                <Phone className="size-4" />
                What we operate
              </Button>
            </div>
          </div>

          {/* Visual column */}
          <div className="relative lg:col-span-7">
            <div data-motion="clipReveal" className="relative aspect-[16/11] overflow-hidden rounded-[2rem] bg-brand-mist shadow-float sm:aspect-[16/10]">
              <Image
                src="/images/hero/hero-architecture.webp"
                alt="Illustrative render of an enterprise data-hall interior"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/65 via-brand-night/10 to-transparent" />
            </div>

            {content.facts.length > 0 && (
              <dl
                data-motion="staggerReveal"
                data-motion-children="popIn"
                className="relative -mt-12 grid grid-cols-2 gap-2.5 px-3 sm:-mt-14 sm:grid-cols-4 sm:gap-3 sm:px-6"
              >
                {content.facts.map((fact, index) => (
                  <div key={`${index}-${fact.label}`} className="hero-glass flex flex-col rounded-2xl px-3.5 py-3.5 sm:px-4">
                    <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-body/70">{fact.label}</dt>
                    <dd className={cn("mt-1 text-[1.25rem] font-extrabold leading-none tracking-[-0.03em] sm:text-[1.5rem]", fact.highlight ? "text-primary" : "text-ink")}>
                      {fact.value}
                    </dd>
                    {fact.note && <dd className="mt-1 text-[11px] leading-snug text-body/75">{fact.note}</dd>}
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </Container>
    </section>
  )
}
