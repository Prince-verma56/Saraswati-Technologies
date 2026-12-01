import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Cloud, Server, ArrowRight } from "lucide-react"

const COMPARISON_ROWS = [
  {
    dimension: "Deployment Speed",
    cloud: "Instantaneous to 24 hours (Pre-configured AMIs and virtual images)",
    onPrem: "24 to 48 hours (Dedicated bare-metal provisioning and verification)",
  },
  {
    dimension: "Resource Elasticity",
    cloud: "Dynamic vertical and horizontal scaling; resize RAM for HANA on demand",
    onPrem: "Fixed physical hardware allocations; custom upgrades on schedule",
  },
  {
    dimension: "Hardware Isolation",
    cloud: "Secure tenant virtualization across AWS, Azure, and GCP clusters",
    onPrem: "100% dedicated bare-metal server with zero shared hypervisor overhead",
  },
  {
    dimension: "Sustained I/O Performance",
    cloud: "High-performance provisioned IOPS SSD EBS / Managed Disks",
    onPrem: "Direct enterprise NVMe bus access; maximum sustained database throughput",
  },
  {
    dimension: "Maintenance Responsibility",
    cloud: "Hardware managed by cloud hyper-scaler; OS & SAP managed by Saraswati",
    onPrem: "Full hardware, network, OS, and SAP Basis managed by Saraswati NOC",
  },
  {
    dimension: "Best Suited For",
    cloud: "Fast prototyping, cloud migration testing, variable project timelines",
    onPrem: "High-volume legacy ERP workloads, sustained batch runs, isolated labs",
  },
]

export function SolutionsComparison() {
  return (
    <section className="py-16 sm:py-20 bg-surface-soft/40 border-y border-border/70">
      <Container>
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <Badge variant="outline" className="text-xs font-semibold uppercase tracking-wider">
            Architecture Blueprint
          </Badge>
          <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Cloud vs. On-Premises: Choosing the Right Foundation
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Every SAP landscape has distinct latency, memory, and compliance requirements. Here is how our two primary deployment tiers compare.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="rounded-3xl border border-border/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface border-b border-border/80">
                  <th className="py-4 px-5 font-bold text-ink w-1/4">Evaluation Dimension</th>
                  <th className="py-4 px-5 font-bold text-primary w-3/8">
                    <div className="flex items-center gap-1.5">
                      <Cloud className="size-4" />
                      <span>SAP Cloud Hosting</span>
                    </div>
                  </th>
                  <th className="py-4 px-5 font-bold text-ink w-3/8">
                    <div className="flex items-center gap-1.5">
                      <Server className="size-4" />
                      <span>Dedicated On-Premises</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr key={idx} className="hover:bg-surface-soft/50 transition-colors">
                    <td className="py-4 px-5 font-bold text-ink align-top bg-surface/30">
                      {row.dimension}
                    </td>
                    <td className="py-4 px-5 text-muted-foreground leading-relaxed align-top">
                      {row.cloud}
                    </td>
                    <td className="py-4 px-5 text-muted-foreground leading-relaxed align-top">
                      {row.onPrem}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom Card Actions */}
          <div className="p-5 bg-surface/40 border-t border-border/70 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-muted-foreground">
              Unsure which model fits your SAP landscape? Our team can audit your technical spec.
            </span>
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="outline"
                className="text-xs font-semibold"
                render={<Link href="/products?deployment=Cloud" />}
              >
                Browse Cloud Servers
              </Button>
              <Button
                size="sm"
                className="text-xs font-semibold gap-1.5"
                render={<Link href="/contact" />}
              >
                Request Architectural Sizing
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
