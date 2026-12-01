import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Cloud,
  Server,
  Terminal,
  DatabaseBackup,
  ShieldAlert,
  Cpu,
  ArrowRight,
  CheckCircle2,
} from "lucide-react"

const SOLUTIONS = [
  {
    id: "cloud-hosting",
    title: "SAP Cloud Server Hosting",
    category: "Cloud Infrastructure",
    description:
      "Enterprise SAP landscape hosting deployed across AWS, Microsoft Azure, and Google Cloud Platform with automated scaling, multi-AZ failover, and optimized memory sizing.",
    features: [
      "Custom memory sizing for SAP HANA workloads",
      "Dynamic vertical scaling for month-end batch runs",
      "Direct cloud peering and ExpressRoute / DirectConnect support",
      "High availability auto-restart clustering",
    ],
    icon: Cloud,
    href: "/products?category=ERP+Solutions",
  },
  {
    id: "on-premises-servers",
    title: "Dedicated On-Premises Server Hosting",
    category: "Dedicated Bare-Metal",
    description:
      "High-throughput physical rack servers configured specifically for sustained SAP database I/O, large-scale ECC 6.0 IDES, and dedicated private enterprise instances.",
    features: [
      "Isolated bare-metal compute resources with zero noisy neighbors",
      "Enterprise NVMe storage tiers with sustained IOPS",
      "Custom kernel tuning for Linux and Windows Server platforms",
      "Direct hardware maintenance and continuous telemetry",
    ],
    icon: Server,
    href: "/products?deployment=On-Premises",
  },
  {
    id: "remote-server-access",
    title: "High-Performance Remote SAP GUI Access",
    category: "Secure Connectivity",
    description:
      "Low-latency remote server connectivity providing authenticated technical teams with instantaneous access to SAP GUI, Fiori Launchpad, and Web IDE environments.",
    features: [
      "End-to-end SSL encryption with multi-factor authentication",
      "Sub-50ms latency routing across Indian and international hubs",
      "Dedicated developer and administrative user profiles",
      "Comprehensive session monitoring and access auditing",
    ],
    icon: Terminal,
    href: "/products",
  },
  {
    id: "backup-dr",
    title: "Automated Daily Backup & Disaster Recovery",
    category: "Business Continuity",
    description:
      "Multi-tier disaster recovery architecture ensuring business continuity through daily transactional snapshots, off-site replication, and validated recovery drills.",
    features: [
      "Automated daily SAP HANA database snapshots and transaction logs",
      "Geographically separated secondary off-site backup copies",
      "Tested RPO (Recovery Point Objective) under 1 hour",
      "Documented disaster recovery drill protocols and SLAs",
    ],
    icon: DatabaseBackup,
    href: "/services",
  },
  {
    id: "security-compliance",
    title: "High Availability & Hardened Enterprise Security",
    category: "Cybersecurity & Uptime",
    description:
      "Defense-in-depth network architecture with hardware firewalls, proactive intrusion prevention, operating system hardening, and continuous patch orchestration.",
    features: [
      "Perimeter hardware firewalls with DDoS mitigation",
      "OS-level kernel hardening following SAP security baselines",
      "Regular SAP Security Notes (SPS) and patch evaluation",
      "Isolated VLAN segmentation between DB and App tiers",
    ],
    icon: ShieldAlert,
    href: "/services",
  },
  {
    id: "managed-basis",
    title: "24x7x365 Managed Basis Technical Administration",
    category: "NOC Engineering",
    description:
      "Round-the-clock technical administration conducted by certified engineers from our Rajasthan NOC facility, handling system dumps, memory bottlenecks, and kernel updates.",
    features: [
      "Continuous system telemetry, lock analysis, and dump investigation",
      "Proactive threshold alerting for CPU, memory, and tablespaces",
      "System copy, landscape refresh, and client export/import",
      "Dedicated escalation engineers on 24x7 standby",
    ],
    icon: Cpu,
    href: "/services",
  },
]

export function SolutionsGrid() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-3">
          <div className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-primary/70 rounded-full" />
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Our Core Architectures
            </span>
            <span className="w-4 h-0.5 bg-primary/70 rounded-full" />
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
            Comprehensive SAP Infrastructure Solutions
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Engineered to support full SAP lifecycles—from initial sandbox scoping and development testing to high-availability production workloads.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SOLUTIONS.map((sol) => {
            const Icon = sol.icon
            return (
              <div
                key={sol.id}
                id={sol.id}
                className="group flex flex-col justify-between p-6 sm:p-7 rounded-3xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-all text-left scroll-mt-24"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                      <Icon className="size-5" />
                    </div>
                    <Badge variant="outline" className="text-[11px] font-medium text-muted-foreground">
                      {sol.category}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-lg font-bold text-ink group-hover:text-primary transition-colors tracking-tight">
                      {sol.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {sol.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-border/60 space-y-2">
                    {sol.features.map((feat, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-ink">
                        <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="text-[11px] text-muted-foreground">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-border/60">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs font-semibold justify-between group-hover:border-primary/40 group-hover:text-primary"
                    render={<Link href={sol.href} />}
                  >
                    <span>Explore Systems</span>
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
