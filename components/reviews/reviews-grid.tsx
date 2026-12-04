import * as React from "react"
import { Container } from "@/components/layout/container"
import { ReviewCard } from "@/components/reviews/review-card"
import { VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"

/**
 * Every client review Saraswati Technologies publishes, verbatim, each beside
 * the company's own logo. The list and the wording live in
 * `VERIFIED_TESTIMONIALS`, shared with the homepage carousel and the About
 * page, so no page can show a different version of the same review.
 */
export function ReviewsGrid() {
  return (
    <section className="section-y bg-background" aria-labelledby="reviews-grid-heading">
      <Container>
        <h2 id="reviews-grid-heading" className="sr-only">
          Published client reviews
        </h2>
        {/* A masonry column flow: reviews differ in length, so an even grid
            would leave tall gaps under the short ones. */}
        <div data-motion="staggerReveal" className="columns-1 gap-6 md:columns-2 xl:columns-3">
          {VERIFIED_TESTIMONIALS.map((item) => (
            <div key={item.id} className="mb-6 break-inside-avoid">
              <ReviewCard item={item} />
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
