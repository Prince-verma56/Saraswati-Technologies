import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { cn } from "@/lib/utils"

/**
 * Capabilities the company publishes: SAP hosting on cloud and on-premises
 * infrastructure, Basis administration, remote access, backup and recovery,
 * and implementation, upgrades and integration. Each is image-led, using the
 * project's own infrastructure photography.
 */
const CAPABILITIES = [
  {
    title: "SAP cloud hosting",
    summary: "SAP landscapes provisioned on cloud infrastructure and sized to the workload, with the networking and access layer configured around them.",
    image: "/images/experience/cloud-hosting.webp",
    alt: "Cloud infrastructure racks lit in blue",
    href: "/solutions",
    span: "lg:col-span-7 lg:row-span-2",
    aspect: "aspect-[16/10] lg:aspect-auto lg:h-full",
  },
  {
    title: "On-premises infrastructure",
    summary: "Dedicated bare-metal servers in our own facility for teams that need isolated hardware.",
    image: "/images/experience/dedicated-servers.webp",
    alt: "Enterprise server cabinets in a data hall",
    href: "/solutions",
    span: "lg:col-span-5",
    aspect: "aspect-[16/9]",
  },
  {
    title: "SAP Basis administration",
    summary: "Day-to-day technical administration: kernel and support-package maintenance, monitoring, transports and user administration.",
    image: "/images/experience/monitoring-operations.webp",
    alt: "Engineer reading a monitoring wall",
    href: "/services#basis-administration",
    span: "lg:col-span-5",
    aspect: "aspect-[16/9]",
  },
  {
    title: "Secure remote access",
    summary: "SSL-secured access to SAP GUI and Fiori environments for consultants and project teams.",
    image: "/images/experience/remote-access.webp",
    alt: "Remote workstation connected to an SAP environment",
    href: "/solutions#remote-server-access",
    span: "lg:col-span-4",
    aspect: "aspect-[4/3]",
  },
  {
    title: "Backup & recovery",
    summary: "Scheduled backups and documented restoration procedures that keep project data recoverable.",
    image: "/images/experience/backup-recovery.webp",
    alt: "Backup storage arrays",
    href: "/services#backup-dr",
    span: "lg:col-span-4",
    aspect: "aspect-[4/3]",
  },
  {
    title: "Implementation & integration",
    summary: "SAP implementation, upgrades and integration work alongside the infrastructure that runs it.",
    image: "/images/experience/landscape-migration.webp",
    alt: "Engineers planning a landscape migration",
    href: "/services",
    span: "lg:col-span-4",
    aspect: "aspect-[4/3]",
  },
]

export function AboutExpertise() {
  return (
    <section className="section-y border-y border-border/60 bg-surface-soft/40" aria-labelledby="about-expertise-heading">
      <Container>
        <div className="max-w-2xl">
          <p data-motion="softReveal" className="text-eyebrow text-primary">
            Our expertise
          </p>
          <h2 id="about-expertise-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
            What we actually operate
          </h2>
          <p data-motion="softReveal" data-motion-delay="0.2" className="text-lead mt-5 text-body">
            Six areas of work, all of them infrastructure and technical support for SAP systems. Nothing outside that scope is offered.
          </p>
        </div>

        <ul data-motion="staggerReveal" className="mt-12 grid gap-4 lg:grid-cols-12">
          {CAPABILITIES.map((capability) => (
            <li key={capability.title} className={cn("min-w-0", capability.span)}>
              <Link
                href={capability.href}
                className="surface-card group flex h-full flex-col overflow-hidden rounded-[1.5rem] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <div className={cn("relative w-full overflow-hidden", capability.aspect)}>
                  <Image
                    src={capability.image}
                    alt={capability.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/45 via-transparent to-transparent" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="flex items-start justify-between gap-3 text-[17px] font-bold tracking-[-0.018em] text-ink">
                    {capability.title}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-body/85">{capability.summary}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
