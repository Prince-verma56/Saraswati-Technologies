import * as React from "react"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"

const MILESTONES = [
  {
    year: "2015",
    title: "Founding in Rajasthan",
    description:
      "Saraswati Technologies is founded in Sri Ganganagar, delivering bare-metal SAP ERP and ECC 6.0 server access to independent consultancies and technical practices.",
  },
  {
    year: "2018",
    title: "Remote Access Network Expansion",
    description:
      "Deployed high-performance SSL-encrypted remote desktop and SAP GUI access gateways with sub-50ms latency across Indian enterprise corridors.",
  },
  {
    year: "2021",
    title: "SAP PartnerEdge Authorization",
    description:
      "Formally recognized as an SAP PE Service Partner, cementing our commitment to certified operational standards and professional Basis infrastructure governance.",
  },
  {
    year: "2023",
    title: "Multi-Cloud S/4HANA Scaling",
    description:
      "Expanded our infrastructure portfolio to include multi-cloud deployments on AWS, Azure, and GCP, alongside automated daily SAP HANA snapshot replication.",
  },
  {
    year: "2026",
    title: "Platform Digital Modernization",
    description:
      "Launched our rebuilt enterprise portal featuring 50+ verified system configurations, instant architectural sizing, and streamlined customer account tools.",
  },
]

export function AboutTimeline() {
  return (
    <section className="py-16 sm:py-20 bg-surface-soft/40 border-y border-border/70">
      <Container>
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-3">
          <Badge variant="outline" className="text-xs font-semibold uppercase tracking-wider">
            Our Journey
          </Badge>
          <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            A Decade of Continuous Technical Evolution
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Key milestones marking our growth from a local server lab to an enterprise SAP infrastructure provider.
          </p>
        </div>

        <div data-motion="staggerReveal" className="max-w-3xl mx-auto space-y-6">
          {MILESTONES.map((item, idx) => (
            <div
              key={idx}
              className="relative pl-8 sm:pl-10 before:absolute before:left-3 before:top-3 before:bottom-0 before:w-0.5 before:bg-border/80 last:before:hidden text-left"
            >
              <div className="absolute left-1.5 top-2.5 size-3.5 rounded-full border-2 border-primary bg-white" />
              <div className="p-5 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-primary font-mono">
                    {item.year}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
                    Milestone 0{idx + 1}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
