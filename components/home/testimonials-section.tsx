import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { ClientLogo, Rating, ReviewAttribution } from "@/components/reviews/review-card"
import { Button } from "@/components/ui/button"
import { VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"

type TestimonialsContent = PageContent<typeof homePage>["sections"]["testimonials"]["data"]
const DEFAULTS = defaultPageContent(homePage).sections.testimonials.data

/**
 * Heading copy comes from Page Content › Home › Testimonials. The reviews are
 * the published ones, reproduced verbatim beside each client's own logo.
 */
export function TestimonialsSection({ content = DEFAULTS }: { content?: TestimonialsContent } = {}) {
  return (
    <section className="section-y w-full overflow-hidden" aria-labelledby="testimonials-heading">
      <Container>
        <SectionHeading
          align="center"
          eyebrow={content.eyebrow}
          id="testimonials-heading"
          title={content.heading}
          description={content.description}
          actions={
            <Button
              variant="outline"
              className="h-11 gap-2 rounded-full border-border bg-white px-5 text-sm font-semibold hover:border-primary/40 hover:text-deep-blue"
              render={<Link href={content.ctaHref} />}
            >
              {content.ctaLabel}
              <ArrowUpRight className="size-4" />
            </Button>
          }
        />

        <div className="mt-10 sm:mt-14">
          <EditorialCarousel label="Client testimonials" revealSlides="slideIn" slideClassName="basis-[88%] md:basis-[50%] xl:basis-[38%]">
            {VERIFIED_TESTIMONIALS.map((item) => (
              <figure
                key={item.id}
                className="surface-card flex h-full flex-col justify-between rounded-[1.75rem] p-7 sm:p-9"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span aria-hidden="true" className="block font-serif text-6xl leading-[0.6] text-primary/25">&ldquo;</span>
                    <Rating value={item.rating} />
                  </div>
                  <blockquote className="mt-5 space-y-3 text-[1.0125rem] font-medium leading-[1.65] tracking-[-0.01em] text-ink sm:text-[1.075rem]">
                    {item.quote.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </blockquote>
                </div>
                <figcaption className="mt-8 flex items-center gap-4 border-t border-border/70 pt-6">
                  <ClientLogo logo={item.logo} />
                  <ReviewAttribution item={item} />
                </figcaption>
              </figure>
            ))}
          </EditorialCarousel>
        </div>
      </Container>
    </section>
  )
}
