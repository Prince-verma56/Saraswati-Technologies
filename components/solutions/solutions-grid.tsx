import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowRight, CheckCircle2 } from "lucide-react"

type VisualKind = "cloud" | "rack" | "access" | "backup" | "security" | "basis"

const SOLUTIONS: {
  id: string
  title: string
  category: string
  description: string
  features: string[]
  visual: VisualKind
  href: string
  layout: "feature" | "portrait" | "compact" | "wide"
}[] = [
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
    visual: "cloud",
    href: "/products?deployment=Cloud",
    layout: "feature",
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
    visual: "rack",
    href: "/products?deployment=On-Premises",
    layout: "portrait",
  },
  {
    id: "remote-server-access",
    title: "High-Performance Remote SAP GUI Access",
    category: "Secure Connectivity",
    description:
      "Low-latency remote server connectivity providing authenticated technical teams with instantaneous access to SAP GUI, Fiori Launchpad, and Web IDE environments.",
    features: [
      "End-to-end SSL encryption with multi-factor authentication",
      "Dedicated developer and administrative user profiles",
      "Comprehensive session monitoring and access auditing",
    ],
    visual: "access",
    href: "/products",
    layout: "compact",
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
      "Documented disaster recovery drill protocols and SLAs",
    ],
    visual: "backup",
    href: "/services",
    layout: "compact",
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
    visual: "security",
    href: "/services",
    layout: "compact",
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
    visual: "basis",
    href: "/services",
    layout: "wide",
  },
]

export function SolutionsGrid() {
  return (
    <section className="bg-background py-16 sm:py-20">
      <Container>
        <div className="mb-10 grid gap-4 md:mb-12 md:grid-cols-[minmax(0,1fr)_minmax(240px,420px)] md:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">Our Core Architectures</p>
            <h2 data-motion="textLineReveal" className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl md:text-4xl">
              Comprehensive SAP Infrastructure Solutions
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Engineered to support full SAP lifecycles—from initial sandbox scoping and development testing to high-availability production workloads.
          </p>
        </div>

        <div data-motion="staggerReveal" data-motion-axis="x" className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
          {SOLUTIONS.map((solution) => (
            <article
              key={solution.id}
              id={solution.id}
              className={[
                "group scroll-mt-24 overflow-hidden rounded-[24px] border border-border/80 bg-white shadow-2xs transition-[border-color,box-shadow] duration-300 hover:border-primary/30 hover:shadow-card",
                solution.layout === "feature" ? "md:col-span-7" : "",
                solution.layout === "portrait" ? "md:col-span-5" : "",
                solution.layout === "compact" ? "md:col-span-4" : "",
                solution.layout === "wide" ? "md:col-span-12" : "",
              ].join(" ")}
            >
              {solution.layout === "feature" && (
                <div className="grid h-full md:grid-cols-[0.9fr_1.1fr]">
                  <SolutionVisual kind={solution.visual} className="min-h-44 md:min-h-full" />
                  <SolutionCopy solution={solution} />
                </div>
              )}

              {solution.layout === "portrait" && (
                <div className="flex h-full flex-col">
                  <SolutionVisual kind={solution.visual} className="min-h-44" />
                  <SolutionCopy solution={solution} />
                </div>
              )}

              {solution.layout === "compact" && (
                <div className="flex h-full flex-col">
                  <SolutionVisual kind={solution.visual} className="min-h-36" />
                  <SolutionCopy solution={solution} compact />
                </div>
              )}

              {solution.layout === "wide" && (
                <div className="grid h-full md:grid-cols-[0.85fr_1.15fr]">
                  <SolutionVisual kind={solution.visual} className="min-h-44 md:min-h-full" />
                  <SolutionCopy solution={solution} wide />
                </div>
              )}
            </article>
          ))}
        </div>
      </Container>
    </section>
  )
}

function SolutionCopy({
  solution,
  compact = false,
  wide = false,
}: {
  solution: (typeof SOLUTIONS)[number]
  compact?: boolean
  wide?: boolean
}) {
  return (
    <div className={[
      "flex min-w-0 flex-1 flex-col p-5 sm:p-6",
      compact ? "p-5" : "",
      wide ? "md:p-7" : "",
    ].join(" ")}>
      <Badge variant="outline" className="mb-3 w-fit text-[10px] font-semibold text-muted-foreground">
        {solution.category}
      </Badge>
      <h3 className="text-base font-bold leading-snug tracking-tight text-ink transition-colors duration-250 group-hover:text-deep-blue sm:text-lg">
        {solution.title}
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {solution.description}
      </p>
      <ul className={[
        "mt-4 grid gap-x-5 gap-y-2 border-t border-border/70 pt-4 text-[11px] text-muted-foreground",
        wide ? "sm:grid-cols-2" : "",
      ].join(" ")}>
        {solution.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span className="leading-snug">{feature}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 border-t border-border/70 pt-4">
        <Button
          variant="outline"
          size="sm"
          className="h-9 w-full justify-between text-xs font-semibold transition-colors duration-250 hover:border-primary/40 hover:bg-primary/5 hover:text-deep-blue"
          render={<Link href={solution.href} />}
        >
          <span>Explore Systems</span>
          <ArrowRight className="size-3.5 transition-transform duration-250 group-hover:translate-x-0.5" />
        </Button>
      </div>
    </div>
  )
}

function SolutionVisual({ kind, className = "" }: { kind: VisualKind; className?: string }) {
  const visuals: Record<VisualKind, { src: string; alt: string }> = {
    cloud: { src: "/images/experience/cloud-hosting.webp", alt: "Cloud infrastructure supporting SAP workloads" },
    rack: { src: "/images/experience/dedicated-servers.webp", alt: "Dedicated enterprise server infrastructure" },
    access: { src: "/images/experience/remote-access.webp", alt: "Secure remote access to enterprise systems" },
    backup: { src: "/images/experience/backup-recovery.webp", alt: "Enterprise backup and recovery infrastructure" },
    security: { src: "/images/experience/infrastructure-security.webp", alt: "Hardened enterprise infrastructure" },
    basis: { src: "/images/experience/monitoring-operations.webp", alt: "Infrastructure monitoring and operations" },
  }
  const visual = visuals[kind]

  return (
    <div className={`solution-visual relative overflow-hidden bg-surface-soft ${className}`}>
      <Image
        src={visual.src}
        alt={visual.alt}
        fill
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 40vw"
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-primary/10 via-transparent to-white/15" />
    </div>
  )
}
