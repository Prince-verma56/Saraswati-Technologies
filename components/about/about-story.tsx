import * as React from "react"
import { Container } from "@/components/layout/container"
import { ShieldCheck, HeartHandshake, Eye, Award } from "lucide-react"

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: "Uncompromising Technical Precision",
    description:
      "We operate strictly within our technical expertise—SAP Basis, Linux/Windows operating systems, HANA databases, and network latency optimization. We never over-promise or misrepresent our capabilities.",
  },
  {
    icon: Eye,
    title: "Radical Commercial Transparency",
    description:
      "All server configurations operate under transparent licensing frameworks and published pricing guidelines. Invoices clearly reflect 18% GST with zero hidden support surcharges.",
  },
  {
    icon: HeartHandshake,
    title: "Real Humans, 24x7 Availability",
    description:
      "When our clients experience a critical lock table or dump during month-end closing, they speak directly to certified SAP Basis engineers at our Rajasthan facility—never an offshore chatbot.",
  },
  {
    icon: Award,
    title: "Respect for Proprietary Boundaries",
    description:
      "We honor intellectual property strictly. We operate under SAP NCL guidelines, do not distribute copyrighted materials, and focus on delivering premier infrastructure and support services.",
  },
]

export function AboutStory() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Text */}
          <div className="lg:col-span-6 space-y-4 text-left">
            <div className="inline-flex items-center gap-2">
              <span className="w-4 h-0.5 bg-primary/70 rounded-full" />
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Our Genesis & Mission
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
              Bridging the Gap Between Complex SAP Architecture and Reliable Infrastructure
            </h2>

            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              In 2015, Saraswati Technologies was founded with a singular conviction: mid-sized consultancies, enterprises, and technical teams in India required dependable, enterprise-grade SAP hosting environments without the astronomical overhead of building private on-premises data centers from scratch.
            </p>

            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Over the past decade, we have steadily grown from a regional server provider into an authorized SAP PartnerEdge Service Partner (2021). Today, we host more than 500 SAP instances across dedicated bare-metal racks and multi-cloud platforms, backed by a 24x7 network operations center in Sri Ganganagar, Rajasthan.
            </p>
          </div>

          {/* Right Core Principles Grid */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PRINCIPLES.map((principle, idx) => {
              const Icon = principle.icon
              return (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2.5 text-left"
                >
                  <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-ink">
                    {principle.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {principle.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </Container>
    </section>
  )
}
