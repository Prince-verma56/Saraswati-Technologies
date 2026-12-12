import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { TestimonialCard } from "@/components/reviews/testimonial-card"
import { Button } from "@/components/ui/button"
import { VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"

type TestimonialsContent = PageContent<typeof homePage>["sections"]["testimonials"]["data"]
const DEFAULTS = defaultPageContent(homePage).sections.testimonials.data

/**
 * Heading copy comes from Page Content › Home › Testimonials. The reviews are
 * the published ones, reproduced verbatim beside each client's own logo — the
 * card shows the opening of each and reveals the rest in place, so the section
 * stays compact without a word being rewritten.
 */
export function TestimonialsSection({ content = DEFAULTS }: { content?: TestimonialsContent } = {}) {
  return (
    <section data-analytics-section="home.testimonials" data-analytics-label="Testimonials" className="section-y w-full overflow-hidden" aria-labelledby="testimonials-heading">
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

        <div className="mt-9 sm:mt-12">
          <EditorialCarousel
            label="Client testimonials"
            revealSlides="slideIn"
            slideClassName="basis-[86%] sm:basis-[58%] md:basis-[46%] lg:basis-[36%] xl:basis-[31%] 2xl:basis-[27%]"
          >
            {VERIFIED_TESTIMONIALS.map((item) => (
              <TestimonialCard key={item.id} item={item} />
            ))}
          </EditorialCarousel>
        </div>
      </Container>
    </section>
  )
}
