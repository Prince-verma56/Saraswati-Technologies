import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, Quote } from "lucide-react"
import { Container } from "@/components/layout/container"
import { TRUSTED_PARTNERS, VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"

/** Optical height per mark, so wide and square logos read at the same weight. */
const LOGO_HEIGHT: Record<string, string> = {
  SAP: "h-7 sm:h-8",
  AWS: "h-7 sm:h-8",
  "Microsoft Azure": "h-6 sm:h-7",
  "Google Cloud": "h-9 sm:h-11",
  "Red Hat": "h-6 sm:h-7",
}

/** Two named clients whose words are already published on the company's own site. */
const FEATURED = VERIFIED_TESTIMONIALS.slice(0, 2)

/**
 * Trust section: the technology platforms the company hosts and supports, and
 * two client statements it already publishes under their own names. No partner
 * badge, certification or affiliation is shown that the business has not
 * published itself, and no client logo is invented.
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

            {/* Published client statements */}
            <div data-motion="staggerReveal" className="mt-4 grid gap-4 sm:grid-cols-2">
              {FEATURED.map((testimonial) => (
                <figure key={testimonial.id} className="surface-card flex h-full flex-col rounded-2xl p-5">
                  <Quote aria-hidden="true" className="size-5 text-primary/45" />
                  <blockquote className="mt-3 flex-1 text-[14px] leading-relaxed text-body">“{testimonial.quote}”</blockquote>
                  <figcaption className="mt-4 border-t border-ink/8 pt-3">
                    <span className="block text-[13.5px] font-bold text-ink">{testimonial.name}</span>
                    <span className="block text-[12px] text-body/75">
                      {testimonial.role}, {testimonial.company}
                    </span>
                    <span className="block text-[11.5px] text-body/60">{testimonial.location}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
