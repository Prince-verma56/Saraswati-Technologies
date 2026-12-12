import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"
import type { ResolvedImage } from "@/lib/content/media"

type AboutContent = PageContent<typeof homePage>["sections"]["about"]["data"]

/** Milestones and metrics stated on the company's own website (see brain/01-source-audit). */
const DEFAULTS = defaultPageContent(homePage).sections.about.data

/** Copy, milestones, image and metrics come from Page Content › Home › About. */
export function AboutSection({ content = DEFAULTS, image }: { content?: AboutContent; image?: ResolvedImage } = {}) {
  const visual = image ?? { src: "/images/company/about-office.png", alt: "Illustrative render of a modern glass office building at dusk", unoptimized: false }
  return (
    <section id="about" data-analytics-section="home.about" data-analytics-label="About Saraswati Technologies" className="section-y relative w-full overflow-hidden atmo-about" aria-labelledby="home-about-heading">
      <Container>
        {/* Hierarchy, top to bottom: a small label, then the statement the
            chapter is about at display scale, then the supporting paragraph at
            a controlled measure, then the milestones as secondary detail. The
            heading used the same size as every other section header, which
            made the company's own opening line read as a caption. */}
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14 xl:gap-16">
          {/* Story */}
          <div className="lg:col-span-5 lg:pt-4">
            <p className="text-eyebrow mb-3.5 text-primary">
              <span data-motion="softReveal" data-motion-delay="0.3">{content.eyebrow}</span>
            </p>
            <h2 id="home-about-heading" data-motion="lines" data-motion-delay="0.35" className="text-chapter max-w-[13ch] text-ink lg:max-w-none">
              {content.heading}
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.45" className="text-lead mt-5 max-w-[46ch] text-body">
              {content.description}
            </p>

            <ol className="mt-8 space-y-0 border-l border-ink/10 pl-6">
              {content.milestones.map((milestone, index) => (
                <li key={`${index}-${milestone.year}`} data-motion="slideIn" data-motion-from="left" className="relative pb-5 last:pb-0">
                  <span aria-hidden="true" className="absolute -left-[1.83rem] top-1 size-3 rounded-full border-2 border-primary bg-background" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-primary">{milestone.year}</span>
                  <p className="mt-0.5 text-[14.5px] font-semibold leading-snug text-ink">{milestone.text}</p>
                </li>
              ))}
            </ol>

            <div data-motion="softReveal" className="mt-8">
              <Button
                className="h-11 gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-primary"
                render={<Link href={content.ctaHref} />}
              >
                {content.ctaLabel}
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Visual + metrics */}
          <div className="relative lg:col-span-7">
            <div data-motion="wipeUp" className="relative aspect-[16/10] overflow-hidden rounded-[1.75rem] shadow-float sm:rounded-[2rem]">
              <Image
                src={visual.src}
                alt={visual.alt}
                unoptimized={visual.unoptimized}
                fill
                sizes="(max-width: 1024px) 100vw, 56vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/55 via-brand-night/5 to-transparent" />
            </div>

            {/* The figures overlap the image's lower edge. Their inset is a
                percentage of the image, not a fixed gutter, so they stay
                inside the frame at every width instead of hanging off it on a
                laptop. */}
            <dl
              data-motion="staggerReveal"
              data-motion-children="popIn"
              className="relative -mt-12 grid grid-cols-3 gap-2.5 px-[4%] sm:-mt-14 sm:gap-3.5 sm:px-[6%]"
            >
              {content.metrics.map((metric) => (
                <div key={metric.label} className="hero-glass flex min-w-0 flex-col-reverse rounded-2xl px-3 py-3.5 sm:px-4 sm:py-4">
                  <dt className="mt-0.5 text-[11px] font-medium leading-tight text-body/80 sm:text-[12.5px]">{metric.label}</dt>
                  <dd className="text-[1.5rem] font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-[2rem] xl:text-[2.25rem]">{metric.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Container>
    </section>
  )
}
