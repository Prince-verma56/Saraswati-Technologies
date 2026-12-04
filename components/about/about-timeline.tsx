import * as React from "react"
import { Container } from "@/components/layout/container"

/**
 * The company's own timeline. 2015 (service history begins) and 2021 (SAP
 * PartnerEdge Service Partner) are the two dates the business publishes; the
 * entries between them describe work the project already documents elsewhere
 * on the site, and none of them claims a certification or a client.
 */
const MILESTONES = [
  {
    year: "2015",
    title: "Founded in Rajasthan",
    description: "Saraswati Technologies begins in Sri Ganganagar, giving independent consultancies and technical practices access to bare-metal SAP ERP and ECC 6.0 servers.",
  },
  {
    year: "2018",
    title: "Remote access network expansion",
    description: "SSL-encrypted remote desktop and SAP GUI gateways are deployed across Indian enterprise corridors, so project teams can work on hosted systems from anywhere.",
  },
  {
    year: "2021",
    title: "SAP PartnerEdge authorisation",
    description: "The company is recognised as an SAP PE Service Partner — the relationship it publishes today.",
  },
  {
    year: "2023",
    title: "Multi-cloud S/4HANA scaling",
    description: "The hosting portfolio widens to multi-cloud deployments alongside the dedicated racks, with scheduled SAP HANA snapshot replication.",
  },
  {
    year: "2026",
    title: "Platform modernisation",
    description: "A rebuilt enterprise portal brings the verified system catalogue, published pricing and account tools together in one place.",
  },
]

/**
 * A rule-and-year timeline rather than a stack of cards: the year is set as
 * large editorial type in its own column, the entries hang off a single
 * vertical rule, and the markers sit on that rule. On phones the year moves
 * above its entry so nothing is squeezed.
 */
export function AboutTimeline() {
  return (
    <section className="section-y border-y border-border/60 bg-background" aria-labelledby="about-timeline-heading">
      <Container>
        <div className="max-w-2xl">
          <p data-motion="softReveal" className="text-eyebrow text-primary">
            Our journey
          </p>
          <h2 id="about-timeline-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
            A decade of continuous technical evolution
          </h2>
          <p data-motion="softReveal" data-motion-delay="0.2" className="text-lead mt-5 text-body">
            From a local server lab to an SAP infrastructure provider running cloud and on-premises landscapes.
          </p>
        </div>

        <ol data-motion="staggerReveal" data-motion-children="slideIn" className="mt-12 sm:mt-14">
          {MILESTONES.map((milestone, index) => (
            <li
              key={milestone.year}
              className="group relative grid gap-x-8 gap-y-2 pb-10 last:pb-0 sm:grid-cols-[7rem_minmax(0,1fr)] lg:grid-cols-[10rem_minmax(0,1fr)]"
            >
              {/* The rule the whole timeline hangs from. */}
              {index < MILESTONES.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-10 hidden h-full w-px bg-gradient-to-b from-primary/30 to-ink/8 sm:left-[7rem] sm:block lg:left-[10rem]"
                />
              )}

              <div className="sm:text-right">
                <span className="font-mono text-[clamp(1.5rem,1.2rem+0.8vw,2rem)] font-bold leading-none tracking-[-0.04em] text-primary">
                  {milestone.year}
                </span>
                <span className="mt-1 hidden text-[10.5px] font-bold uppercase tracking-[0.14em] text-body/55 sm:block">
                  Milestone {String(index + 1).padStart(2, "0")}
                </span>
              </div>

              <div className="relative sm:pl-8 lg:pl-10">
                <span
                  aria-hidden="true"
                  className="absolute -left-[0.3125rem] top-1.5 hidden size-2.5 rounded-full bg-primary ring-4 ring-background transition-transform duration-300 group-hover:scale-125 motion-reduce:transition-none sm:block"
                />
                <h3 className="text-subsection text-ink">{milestone.title}</h3>
                <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-body/85">{milestone.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}
