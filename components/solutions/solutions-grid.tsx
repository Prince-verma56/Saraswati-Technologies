import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { Container } from "@/components/layout/container"
import { ArrowRight, Check } from "lucide-react"
import { SectionHeading } from "@/components/layout/section-heading"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { cn } from "@/lib/utils"

type VisualKind = "cloud" | "rack" | "access" | "backup" | "security" | "basis"

const SOLUTIONS: {
  id: string
  title: string
  category: string
  description: string
  features: string[]
  visual: VisualKind
  href: string
  /** A second, quieter link where another part of the site continues the story. */
  secondary?: { href: string; label: string }
  layout: "feature" | "portrait" | "compact" | "wide"
}[] = [
  {
    id: "cloud-hosting",
    title: "SAP Cloud Server Hosting",
    category: "Cloud Infrastructure",
    description:
      "Enterprise SAP landscape hosting on cloud infrastructure, sized for SAP HANA memory requirements and the way your teams use the system.",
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
    // Getting connected needs the client software and the login procedure,
    // both of which live in the download centre.
    secondary: { href: "/downloads", label: "Software & setup guides" },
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
      "Documented restore procedures",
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
      "Perimeter firewalls and network isolation",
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
      "Round-the-clock technical Basis administration for hosted systems: system dumps, memory bottlenecks, kernel updates and landscape housekeeping.",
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

const VISUALS: Record<VisualKind, { src: string; alt: string }> = {
  cloud: { src: "/images/experience/cloud-hosting.webp", alt: "Cloud infrastructure supporting SAP workloads" },
  rack: { src: "/images/experience/dedicated-servers.webp", alt: "Dedicated enterprise server infrastructure" },
  access: { src: "/images/experience/remote-access.webp", alt: "Secure remote access to enterprise systems" },
  backup: { src: "/images/experience/backup-recovery.webp", alt: "Enterprise backup and recovery infrastructure" },
  security: { src: "/images/experience/infrastructure-security.webp", alt: "Hardened enterprise infrastructure" },
  basis: { src: "/images/experience/monitoring-operations.webp", alt: "Infrastructure monitoring and operations" },
}

const byId = (id: string) => SOLUTIONS.find((solution) => solution.id === id)!

function Features({ items, dark = false, columns = false }: { items: string[]; dark?: boolean; columns?: boolean }) {
  return (
    <ul className={cn("grid gap-x-6 gap-y-2.5", columns && "sm:grid-cols-2")}>
      {items.map((feature) => (
        <li key={feature} className="flex items-start gap-2.5 text-[13.5px] leading-snug">
          <span className={cn("mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full", dark ? "bg-white/15 text-white" : "bg-primary/10 text-primary")}>
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className={dark ? "text-white/80" : "text-body"}>{feature}</span>
        </li>
      ))}
    </ul>
  )
}

function ExploreLink({ href, dark = false, label = "Explore systems" }: { href: string; dark?: boolean; label?: string }) {
  return (
    <Link href={href} className={cn("group/link mt-6 inline-flex items-center gap-2 text-sm font-bold", dark ? "text-white" : "text-ink hover:text-primary")}>
      {label}
      <span className={cn("flex size-8 items-center justify-center rounded-full transition-[background-color,transform] duration-300 group-hover/link:translate-x-0.5", dark ? "bg-white text-brand-night" : "bg-ink text-white group-hover/link:bg-primary")}>
        <ArrowRight className="size-3.5" />
      </span>
    </Link>
  )
}

/** Two large image-led compositions for the primary hosting models. */
function FeaturedHosting() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {["cloud-hosting", "on-premises-servers"].map((id, index) => {
        const solution = byId(id)
        const visual = VISUALS[solution.visual]
        return (
          <article key={id} id={id} className="surface-card group scroll-mt-28 overflow-hidden rounded-[2rem]">
            <div data-motion="clipReveal" className="relative aspect-[16/9] overflow-hidden">
              <Image src={visual.src} alt={visual.alt} fill sizes="(max-width: 1024px) 100vw, 46vw" className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]" />
              <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-deep-blue backdrop-blur">
                {String(index + 1).padStart(2, "0")} · {solution.category}
              </span>
            </div>
            <div className="p-6 sm:p-8">
              <h3 data-motion="lines" className="text-subsection text-ink">{solution.title}</h3>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-body">{solution.description}</p>
              <div className="mt-6 border-t border-border/70 pt-6">
                <Features items={solution.features} columns />
              </div>
              <ExploreLink href={solution.href} />
            </div>
          </article>
        )
      })}
    </div>
  )
}

/** Horizontal visual showcase: access, continuity and security. */
function CapabilityShowcase() {
  const ids = ["remote-server-access", "backup-dr", "security-compliance"]
  return (
    <div className="mt-16 sm:mt-20">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h3 data-motion="lines" className="text-subsection max-w-md text-ink">Access, continuity and security around every landscape</h3>
        <p data-motion="softReveal" className="max-w-sm text-sm text-body/80">The three layers that protect a hosted system — swipe on mobile.</p>
      </div>
      <EditorialCarousel label="Access, continuity and security solutions" revealSlides="cardRise" slideClassName="basis-[86%] sm:basis-[60%] lg:basis-[33.333%]">
        {ids.map((id) => {
          const solution = byId(id)
          const visual = VISUALS[solution.visual]
          return (
            <article key={id} id={id} className="surface-card group flex h-full scroll-mt-28 flex-col overflow-hidden rounded-[1.75rem]">
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image src={visual.src} alt={visual.alt} fill sizes="(max-width: 640px) 86vw, (max-width: 1024px) 60vw, 30vw" className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/60 via-transparent to-transparent" />
                <span className="absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-deep-blue">{solution.category}</span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h4 className="text-lg font-bold leading-snug tracking-[-0.02em] text-ink">{solution.title}</h4>
                <p className="mt-2 text-sm leading-relaxed text-body/90">{solution.description}</p>
                <div className="mt-5 flex-1 border-t border-border/70 pt-5">
                  <Features items={solution.features.slice(0, 3)} />
                </div>
                <ExploreLink href={solution.href} label="Learn more" />
                {solution.secondary && (
                  <Link
                    href={solution.secondary.href}
                    className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-primary"
                  >
                    {solution.secondary.label}
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                )}
              </div>
            </article>
          )
        })}
      </EditorialCarousel>
    </div>
  )
}

/** Full-width dark editorial band for managed Basis administration. */
function ManagedBasisFeature() {
  const solution = byId("managed-basis")
  const visual = VISUALS[solution.visual]
  return (
    <article id={solution.id} className="relative mt-16 scroll-mt-28 overflow-hidden rounded-[2.25rem] bg-brand-night sm:mt-20">
      <div aria-hidden="true" className="absolute -left-24 -top-24 size-96 rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.4),transparent)]" />
      <div className="relative grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14">
        <div className="lg:col-span-6">
          <p className="text-eyebrow flex items-center gap-3 text-[#8fb6ff]">
            <span data-motion="softReveal">{solution.category}</span>
          </p>
          <h3 data-motion="lines" className="text-section mt-4 text-white">{solution.title}</h3>
          <p data-motion="softReveal" className="text-lead mt-4 text-white/70">{solution.description}</p>
          <div data-motion="softReveal" className="mt-8">
            <Features items={solution.features} dark columns />
          </div>
          <ExploreLink href={solution.href} dark label="See managed services" />
        </div>
        <div className="lg:col-span-6">
          <div data-motion="wipeUp" className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
            <Image src={visual.src} alt={visual.alt} fill sizes="(max-width: 1024px) 100vw, 44vw" className="object-cover" />
          </div>
        </div>
      </div>
    </article>
  )
}

export function SolutionsGrid() {
  return (
    <section className="section-y" aria-labelledby="core-solutions-heading">
      <Container>
        <SectionHeading
          eyebrow="Our core architectures"
          id="core-solutions-heading"
          title="Comprehensive SAP infrastructure solutions"
          description="From sandbox and training environments to production workloads — hosted, accessed, protected and administered by one team."
        />
        <div className="mt-12">
          <FeaturedHosting />
        </div>
        <CapabilityShowcase />
        <ManagedBasisFeature />
      </Container>
    </section>
  )
}
