import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, GraduationCap, Info } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { servicesPage } from "@/lib/cms/pages/site-pages"
import type { ResolvedImage } from "@/lib/content/media"

type LearningHubContent = PageContent<typeof servicesPage>["sections"]["learningHub"]["data"]

const DEFAULTS = defaultPageContent(servicesPage).sections.learningHub.data

/**
 * SAP Learning Hub & certification access — the flagship block on /services.
 *
 * Every word and the visual come from Page Content › Services › SAP Learning
 * Hub, so nothing here is hard-coded editorial copy. Three things are
 * deliberate:
 *
 *  - It shows no price. The commercial source is the single catalogue product
 *    this section links to; a second price here could drift from it.
 *  - The platform features are attributed to SAP in the markup itself, because
 *    the company's own disclaimer states it does not provide SAP training.
 *  - The subscription-validity line renders only when an administrator has
 *    filled it in, so an unconfirmed duration cannot reach the public page.
 */
export function LearningHubSection({ content = DEFAULTS, image }: { content?: LearningHubContent; image?: ResolvedImage } = {}) {
  const visual = image ?? {
    src: "/images/generated/products/sap-learning-hub-partner-edition.png",
    alt: "Illustrative glass render of an open book representing SAP Learning Hub",
    unoptimized: false,
  }

  return (
    <section id="sap-learning-hub" className="learning-surface relative w-full overflow-hidden scroll-mt-28" aria-labelledby="learning-hub-heading">
      <span aria-hidden="true" className="learning-glow pointer-events-none absolute inset-x-0 top-0" />

      <Container>
        <div className="relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-12 lg:gap-14 lg:py-24">
          {/* Editorial column */}
          <div className="lg:col-span-6">
            <p data-motion="softReveal" className="text-eyebrow flex items-center gap-2.5 text-primary">
              <GraduationCap aria-hidden="true" className="size-4" />
              {content.eyebrow}
            </p>

            <h2 id="learning-hub-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
              {content.heading}
            </h2>

            <p data-motion="softReveal" data-motion-delay="0.2" className="text-lead mt-5 max-w-xl text-body">
              {content.description}
            </p>

            {/* Benefits: a numbered editorial grid, not four oversized white boxes. */}
            {content.benefits.length > 0 && (
              <ol data-motion="staggerReveal" data-motion-children="slideIn" className="mt-9 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {content.benefits.map((benefit, index) => (
                  <li key={`${index}-${benefit.title}`} className="border-t border-ink/10 pt-4">
                    <span aria-hidden="true" className="font-mono text-[11px] font-bold tracking-[0.08em] text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-1.5 text-[15.5px] font-bold tracking-[-0.015em] text-ink">{benefit.title}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-body/85">{benefit.description}</p>
                  </li>
                ))}
              </ol>
            )}

            {/* Only rendered once an administrator has confirmed the duration. */}
            {content.validityNote && (
              <p data-motion="softReveal" className="mt-7 inline-flex items-start gap-2 rounded-full bg-white/70 px-4 py-2 text-[12.5px] font-semibold text-deep-blue ring-1 ring-inset ring-primary/15">
                <Info aria-hidden="true" className="mt-px size-3.5 shrink-0 text-primary" />
                {content.validityNote}
              </p>
            )}

            <div data-motion="softReveal" data-motion-delay="0.15" className="mt-9 flex flex-wrap items-center gap-3">
              <Button className="h-11 gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-primary" render={<Link href={content.ctaHref} />}>
                {content.ctaLabel}
                <ArrowUpRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="h-11 rounded-full border-ink/15 bg-white/60 px-6 text-sm font-semibold text-ink hover:border-primary/40 hover:text-primary"
                render={<Link href={content.secondaryHref} />}
              >
                {content.secondaryLabel}
              </Button>
            </div>
          </div>

          {/* Visual column: the product render on a glass stage, with SAP's own
              listed features as floating plates beside it. */}
          <div className="lg:col-span-6">
            <div data-motion="mediaReveal" className="learning-stage relative isolate overflow-hidden rounded-[2rem] px-6 py-10 sm:px-10 sm:py-12">
              <div className="relative mx-auto aspect-square w-[min(22rem,80%)]">
                <Image
                  src={visual.src}
                  alt={visual.alt}
                  unoptimized={visual.unoptimized}
                  fill
                  sizes="(max-width: 1024px) 70vw, 22rem"
                  className="learning-art object-contain"
                />
              </div>

              {content.features.length > 0 && (
                <ul data-motion="staggerReveal" data-motion-children="popIn" className="relative mt-8 grid gap-2.5">
                  {content.features.map((feature) => (
                    <li key={feature} className="hero-callout flex items-start gap-3 rounded-2xl px-4 py-3">
                      <span aria-hidden="true" className="mt-[0.4rem] size-1.5 shrink-0 rounded-full bg-primary" />
                      <span className="text-[12.5px] font-medium leading-relaxed text-ink">{feature}</span>
                    </li>
                  ))}
                </ul>
              )}

              <p className="relative mt-4 text-center text-[11.5px] font-medium text-body/70">{content.featuresAttribution}</p>
            </div>

            {/* The scope note travels with the offering, never away from it. */}
            <p data-motion="softReveal" className="mt-5 rounded-2xl border border-ink/8 bg-white/60 px-5 py-4 text-[12.5px] leading-relaxed text-body/85">
              {content.scopeNote}
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}
