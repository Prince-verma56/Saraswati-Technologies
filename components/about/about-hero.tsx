import * as React from "react"
import { Container } from "@/components/layout/container"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { aboutPage } from "@/lib/cms/pages/site-pages"
import { cn } from "@/lib/utils"

type AboutHeroContent = PageContent<typeof aboutPage>["sections"]["hero"]["data"]

const DEFAULTS = defaultPageContent(aboutPage).sections.hero.data

/** Introduction and key facts from Page Content › About › Introduction. */
export function AboutHero({ content = DEFAULTS }: { content?: AboutHeroContent } = {}) {
  return (
    <section className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-gradient-to-b from-surface-soft/80 via-background to-background border-b border-border/70 overflow-hidden">
      <div className="absolute top-0 right-1/4 -z-10 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />

      <Container>
        <div className="max-w-3xl space-y-5 text-left">
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-widest text-primary uppercase">{content.eyebrow}</span>
          </div>

          <h1 data-motion="textLineReveal" className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink tracking-tight leading-[1.12]">
            {content.heading}
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">{content.description}</p>

          {/* Key Facts Pill Grid */}
          {content.facts.length > 0 && (
            <div data-motion="staggerReveal" className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-border/60 text-xs">
              {content.facts.map((fact, index) => (
                <div key={`${index}-${fact.label}`} className="p-3 rounded-2xl bg-white border border-border/70 shadow-2xs">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase block">{fact.label}</span>
                  <p className={cn("text-lg font-extrabold mt-0.5", fact.highlight ? "text-primary" : "text-ink")}>{fact.value}</p>
                  {fact.note && <span className="text-[10px] text-muted-foreground">{fact.note}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
