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

/** Copy, image and capability index come from Page Content › Home › Services. */
export function HostingServicesSection({ content = DEFAULTS, image }: { content?: ServicesContent; image?: ResolvedImage } = {}) {
  const visual = image ?? { src: "/images/services/services-sap-glass.png", alt: "Layered glass SAP environment illustrating managed hosting", unoptimized: false }
  return (
    <section id="services" className="section-y relative w-full overflow-hidden" aria-labelledby="home-services-heading">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 size-[36rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.1),transparent)]" />
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Visual */}
          <div className="relative lg:col-span-6">
            <div data-motion="clipReveal" className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-brand-mist shadow-float lg:aspect-[5/5.2]">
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
            <div data-motion="softReveal" data-motion-delay="0.35" className="hero-glass absolute -bottom-6 left-5 right-5 flex items-center gap-4 rounded-2xl p-4 sm:left-auto sm:right-8 sm:w-[19rem]">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ink font-mono text-[11px] font-bold leading-tight text-white">
                24×7
              </span>
              <span>
                <span className="block text-sm font-bold text-ink">{content.badgeTitle}</span>
                <span className="block text-xs text-body/80">{content.badgeText}</span>
              </span>
            </div>
          </div>

          {/* Copy + capability index */}
          <div className="lg:col-span-6">
            <p className="text-eyebrow mb-4 flex items-center gap-3 text-primary">
              <span data-motion="softReveal" data-motion-delay="0.2">{content.eyebrow}</span>
            </p>
            <h2 id="home-services-heading" data-motion="lines" data-motion-delay="0.25" className="text-section text-ink">
              {content.heading}
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.35" className="text-lead mt-4 max-w-xl text-body">
              {content.description}
            </p>

            <ol data-motion="staggerReveal" data-motion-children="slideIn" className="mt-9 border-t border-ink/10">
              {content.capabilities.map((capability, index) => (
                <li key={`${index}-${capability.title}`} className="border-b border-ink/10">
                  <Link
                    href={capability.href}
                    className="group grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-start gap-x-4 py-5 outline-none focus-visible:bg-brand-mist/60"
                  >
                    <span className="pt-0.5 font-mono text-xs font-semibold text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="block text-[17px] font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary">
                        {capability.title}
                      </span>
                      <span className="mt-1 block max-w-md text-sm leading-relaxed text-body/80">{capability.description}</span>
                    </span>
                    <span className="mt-0.5 flex size-9 items-center justify-center rounded-full border border-ink/10 text-ink transition-[background-color,border-color,color,transform] duration-300 group-hover:rotate-[-45deg] group-hover:border-primary group-hover:bg-primary group-hover:text-white">
                      <ArrowRight className="size-4" />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>

            <div data-motion="softReveal" className="mt-9">
              <Button
                variant="outline"
                className="h-11 gap-2 rounded-full border-border bg-white px-6 text-sm font-semibold hover:border-primary/40 hover:text-deep-blue"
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
