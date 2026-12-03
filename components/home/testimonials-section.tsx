import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { Button } from "@/components/ui/button"
import { VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"
import { defaultPageContent, type PageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"

type TestimonialsContent = PageContent<typeof homePage>["sections"]["testimonials"]["data"]
const DEFAULTS = defaultPageContent(homePage).sections.testimonials.data

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
}

/** Heading copy comes from Page Content › Home › Testimonials; quotes stay the verified list. */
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
                className="flex h-full flex-col justify-between rounded-[1.75rem] border border-border/80 bg-white p-7 shadow-[0_1px_2px_rgba(16,43,117,0.04)] transition-[box-shadow,border-color] duration-500 hover:border-primary/25 hover:shadow-float sm:p-9"
              >
                <div>
                  <span aria-hidden="true" className="block font-serif text-6xl leading-[0.6] text-primary/25">&ldquo;</span>
                  <blockquote className="mt-5 text-[1.075rem] font-medium leading-[1.65] tracking-[-0.01em] text-ink sm:text-lg">
                    {item.quote}
                  </blockquote>
                </div>
                <figcaption className="mt-8 flex items-center gap-4 border-t border-border/70 pt-6">
                  <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-brand-violet text-sm font-bold text-white">
                    {initials(item.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-ink">{item.name}</span>
                    <span className="block truncate text-sm text-body/75">
                      {item.role}, {item.company}
                    </span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </EditorialCarousel>
        </div>
      </Container>
    </section>
  )
}
