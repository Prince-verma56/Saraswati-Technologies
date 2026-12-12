import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"
import type { ResolvedImage } from "@/lib/content/media"

type ServicesContent = PageContent<typeof homePage>["sections"]["services"]["data"]

const DEFAULTS = defaultPageContent(homePage).sections.services.data

/**
 * Copy, image and capability index come from Page Content › Home › Services.
 *
 * The two columns are stretched to one height rather than each finding its
 * own: the image used to be given a fixed portrait ratio taller than the list
 * beside it, which left a column of dead space under one or the other at
 * every width. Stretching them means the section is exactly as tall as its
 * content and the frame reads as one composition.
 */
export function HostingServicesSection({ content = DEFAULTS, image }: { content?: ServicesContent; image?: ResolvedImage } = {}) {
  const visual = image ?? { src: "/images/services/services-sap-glass.png", alt: "Layered glass SAP environment illustrating managed hosting", unoptimized: false }
  return (
    <section id="services" data-analytics-section="home.services" data-analytics-label="Our Services" className="section-y-tight relative w-full overflow-hidden" aria-labelledby="home-services-heading">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 size-[36rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.1),transparent)]" />
      <Container>
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-14">
          {/* Visual. On desktop it takes the full height of the row, so the
              two columns finish on the same line — but it keeps half the
              width, so filling that height makes it a generous portrait
              rather than the narrow strip a five-column version produced. */}
          <div className="relative lg:col-span-6 lg:flex lg:flex-col">
            <div
              data-motion="clipReveal"
              className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-brand-mist shadow-float sm:rounded-[2rem] lg:aspect-auto lg:min-h-[28rem] lg:flex-1"
            >
              <Image
                src={visual.src}
                alt={visual.alt}
                unoptimized={visual.unoptimized}
                fill
                sizes="(max-width: 1024px) 100vw, 46vw"
                className="object-cover object-center"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-navy/35 via-transparent to-transparent" />
            </div>
            {/* Verified operating hours as a floating glass badge */}
            {/* The hours badge sits on the image's lower edge, inset from it
                rather than overhanging the section. */}
            <div
              data-motion="softReveal"
              data-motion-delay="0.35"
              className="hero-glass absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-2xl p-3.5 sm:bottom-5 sm:left-5 sm:right-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ink font-mono text-[11px] font-bold leading-tight text-white">
                24×7
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold text-ink">{content.badgeTitle}</span>
                <span className="block text-[11.5px] leading-snug text-body/80">{content.badgeText}</span>
              </span>
            </div>
          </div>

          {/* Copy + capability index */}
          <div className="flex flex-col lg:col-span-6">
            <p className="text-eyebrow mb-3.5 text-primary">
              <span data-motion="softReveal" data-motion-delay="0.2">{content.eyebrow}</span>
            </p>
            <h2 id="home-services-heading" data-motion="lines" data-motion-delay="0.25" className="text-section text-ink">
              {content.heading}
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.35" className="text-lead mt-3.5 max-w-[52ch] text-body">
              {content.description}
            </p>

            <ol data-motion="staggerReveal" data-motion-children="slideIn" className="mt-6 border-t border-ink/10">
              {content.capabilities.map((capability, index) => (
                <li key={`${index}-${capability.title}`} className="border-b border-ink/10">
                  <Link
                    href={capability.href}
                    className="group grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3 py-3.5 outline-none focus-visible:bg-brand-mist/60 xl:grid-cols-[2.25rem_minmax(0,1fr)_auto] xl:gap-x-4"
                  >
                    <span className="pt-0.5 font-mono text-xs font-semibold text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="block text-[16px] font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary xl:text-[17px]">
                        {capability.title}
                      </span>
                      <span className="mt-0.5 block max-w-[46ch] text-[13px] leading-[1.5] text-body/80">{capability.description}</span>
                    </span>
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-ink/10 text-ink transition-[background-color,border-color,color,transform] duration-300 group-hover:rotate-[-45deg] group-hover:border-primary group-hover:bg-primary group-hover:text-white motion-reduce:transition-none">
                      <ArrowRight className="size-3.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>

            <div data-motion="softReveal" className="mt-6">
              <Button
                variant="outline"
                className="h-11 gap-2 whitespace-nowrap rounded-full border-border bg-white px-6 text-sm font-semibold hover:border-primary/40 hover:text-deep-blue"
                render={<Link href={content.ctaHref} />}
              >
                {content.ctaLabel}
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
