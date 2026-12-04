import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { ReviewCard } from "@/components/reviews/review-card"
import { TRUSTED_PARTNERS, VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"

/** Optical height per mark, so wide and square logos read at the same weight. */
const LOGO_HEIGHT: Record<string, string> = {
  SAP: "h-7 sm:h-8",
  AWS: "h-7 sm:h-8",
  "Microsoft Azure": "h-6 sm:h-7",
  "Google Cloud": "h-9 sm:h-11",
  "Red Hat": "h-6 sm:h-7",
}

/** Two of the reviews the company already publishes, shown with the client's own logo. */
const FEATURED = VERIFIED_TESTIMONIALS.slice(0, 2)

/**
 * Trust section: the technology platforms the company hosts and supports, and
 * two of the reviews it already publishes — reproduced verbatim, each beside
 * the client's own logo. No partner badge, certification or affiliation is
 * shown that the business has not published itself, and no logo is invented.
 */
export function AboutTrust() {
  return (
    <section className="section-y border-y border-border/60 bg-surface-soft/40" aria-labelledby="about-trust-heading">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-4">
            <p data-motion="softReveal" className="text-eyebrow text-primary">
              Platforms &amp; proof
            </p>
            <h2 id="about-trust-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
              The platforms we host on, and the people who run on them
            </h2>
            <p data-motion="softReveal" data-motion-delay="0.2" className="mt-5 text-[15px] leading-relaxed text-body">
              Saraswati Technologies is an SAP PartnerEdge Service Partner (2021) and runs hosted landscapes on major cloud platforms and on its own dedicated hardware.
            </p>
            <Link
              href="/reviews"
              className="group mt-6 inline-flex items-center gap-2 text-sm font-bold text-ink transition-colors hover:text-primary"
            >
              All client statements
              <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          </div>

          <div className="lg:col-span-8">
            {/* Technology platforms */}
            <ul
              data-motion="staggerReveal"
              aria-label="Platforms we host and support"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
            >
              {TRUSTED_PARTNERS.map((partner) => (
                <li key={partner.name} className="surface-card flex items-center justify-center rounded-2xl px-4 py-5">
                  <Image
                    src={partner.logoUrl}
                    alt={partner.alt}
                    width={partner.width}
                    height={partner.height}
                    unoptimized
                    className={`w-auto max-w-full object-contain opacity-85 grayscale-[25%] ${LOGO_HEIGHT[partner.name] ?? "h-7"}`}
                  />
                </li>
              ))}
            </ul>

            {/* Published client reviews, verbatim, each with the client's own logo */}
            <div data-motion="staggerReveal" className="mt-4 grid gap-4 sm:grid-cols-2">
              {FEATURED.map((testimonial) => (
                <ReviewCard key={testimonial.id} item={testimonial} className="rounded-2xl p-5 sm:p-5" />
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
