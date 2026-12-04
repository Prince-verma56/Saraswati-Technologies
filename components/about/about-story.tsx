import * as React from "react"
import Image from "next/image"
import { Container } from "@/components/layout/container"

/**
 * The four operating principles. Each is a short, factual statement about how
 * the company works — nothing here claims a certification, a client or a
 * figure that the business has not published.
 */
const PRINCIPLES = [
  {
    title: "Uncompromising technical precision",
    description:
      "We work strictly inside our technical expertise — SAP Basis, Linux and Windows operating systems, HANA databases and network latency. We never over-promise or misrepresent what we can run.",
  },
  {
    title: "Radical commercial transparency",
    description:
      "Server configurations operate under transparent licensing frameworks and published pricing. Invoices state tax clearly, with no hidden support surcharges.",
  },
  {
    title: "Real humans, 24×7",
    description:
      "When a lock table or a dump appears during month-end close, clients speak to SAP Basis engineers at our Rajasthan facility — never to an offshore chatbot.",
  },
  {
    title: "Respect for proprietary boundaries",
    description:
      "We operate under SAP NCL guidelines, do not distribute copyrighted material, and focus on infrastructure and support services.",
  },
]

/**
 * Company story told as an editorial spread rather than a card grid: a wide
 * architectural plate, a pull-quote that carries the founding conviction, the
 * narrative in two columns, and the operating principles as a numbered
 * editorial list separated by rules.
 */
export function AboutStory() {
  return (
    <section className="section-y bg-background">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Plate + pull-quote */}
          <div className="lg:col-span-5">
            <div data-motion="clipReveal" className="relative aspect-[4/3.2] overflow-hidden rounded-[1.75rem] bg-brand-mist">
              <Image
                src="/images/experience/dedicated-servers.webp"
                alt="Rows of enterprise servers in a data hall"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
            </div>
            <figure data-motion="softReveal" className="mt-7 border-l-2 border-primary pl-5">
              <blockquote className="text-[clamp(1.0625rem,0.95rem+0.4vw,1.375rem)] font-semibold leading-snug tracking-[-0.02em] text-ink">
                Dependable, enterprise-grade SAP hosting — without the overhead of building a private data centre.
              </blockquote>
              <figcaption className="mt-2 text-[12.5px] font-medium text-body/70">The conviction the company was founded on, 2015</figcaption>
            </figure>
          </div>

          {/* Narrative */}
          <div className="lg:col-span-7 lg:pt-4">
            <p data-motion="softReveal" className="text-eyebrow text-primary">
              Our genesis &amp; mission
            </p>
            <h2 data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
              Bridging complex SAP architecture and reliable infrastructure
            </h2>

            <div data-motion="softReveal" data-motion-delay="0.2" className="mt-6 grid gap-5 text-[15px] leading-relaxed text-body sm:grid-cols-2">
              <p>
                Saraswati Technologies was founded in 2015 for mid-sized consultancies, enterprises and technical teams in India that needed dependable SAP hosting environments without the cost of building private on-premises data centres from scratch.
              </p>
              <p>
                Over the past decade the company has grown from a regional server provider into an SAP PartnerEdge Service Partner (2021), running SAP instances across dedicated bare-metal racks and multi-cloud platforms, backed by a 24×7 network operations centre in Sri Ganganagar, Rajasthan.
              </p>
            </div>

            {/* Principles: an editorial list, not four identical boxes. */}
            <ol data-motion="staggerReveal" data-motion-children="slideIn" className="mt-10 border-t border-ink/10">
              {PRINCIPLES.map((principle, index) => (
                <li key={principle.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 border-b border-ink/10 py-5">
                  <span aria-hidden="true" className="pt-1 font-mono text-xs font-bold text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[16px] font-bold tracking-[-0.015em] text-ink">{principle.title}</h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-body/85">{principle.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Container>
    </section>
  )
}
