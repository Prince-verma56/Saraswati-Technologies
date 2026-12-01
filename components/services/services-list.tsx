import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { Container } from "@/components/layout/container"
import {
  ArrowRight,
  CheckCircle2,
} from "lucide-react"

const SERVICES = [
  {
    id: "monitoring-telemetry",
    title: "24x7x365 System Telemetry & Proactive Monitoring",
    subtitle: "Real-time anomaly detection across application, database, and OS layers.",
    visual: "/images/experience/monitoring-operations.webp",
    deliverables: [
      "Continuous monitoring of CPU, RAM, and buffer cache utilization",
      "Automated alerting on short dumps (ST22) and lock entries (SM12)",
      "Background job monitoring (SM37) and failed update dispatch alerts (SM13)",
      "Disk I/O latency monitoring and file system threshold alarms",
    ],
  },
  {
    id: "basis-administration",
    title: "Core SAP Basis Administration & Maintenance",
    subtitle: "End-to-end operational governance of client landscapes.",
    visual: "/images/experience/dedicated-servers.webp",
    deliverables: [
      "User security administration, role assignments, and authorization checks",
      "Spool work process management and output device configuration (SPAD)",
      "Correction and Transport System (CTS / TMS) lifecycle management",
      "Client copies, client exports, and non-production system refreshes",
    ],
  },
  {
    id: "landscape-migration",
    title: "Landscape Migration & Cloud Onboarding",
    subtitle: "Low-downtime transition from on-premises to AWS, Azure, or GCP.",
    visual: "/images/experience/landscape-migration.webp",
    deliverables: [
      "Homogeneous and heterogeneous SAP system copies and migrations",
      "Cloud architecture sizing and virtual machine blueprinting",
      "Database migration options (DMO with SUM) for HANA transitions",
      "Post-migration parameter validation and go-live hypercare support",
    ],
  },
  {
    id: "kernel-patching",
    title: "Kernel Upgrades & Support Package Stacks (SPS)",
    subtitle: "Keeping your SAP landscape resilient, compliant, and up-to-date.",
    visual: "/images/experience/server-maintenance.webp",
    deliverables: [
      "SAP Kernel rolling updates and compatibility verification",
      "Support Package Stack (SPS) patching via Software Update Manager (SUM)",
      "Proactive implementation of high-priority SAP Security Notes",
      "Pre-patch sandbox simulation and rollback contingency planning",
    ],
  },
  {
    id: "hana-administration",
    title: "SAP HANA In-Memory Database Administration",
    subtitle: "Maximizing database throughput and in-memory residency.",
    visual: "/images/experience/hana-database.webp",
    deliverables: [
      "Memory management, delta merge monitoring, and column-store optimization",
      "HANA System Replication (HSR) configuration and failover testing",
      "HANA Cockpit and Studio administration, trace analysis, and sizing",
      "Persistent memory and storage tiering configuration",
    ],
  },
  {
    id: "backup-dr",
    title: "Backup Engineering & Disaster Recovery Drills",
    subtitle: "Zero-data-loss protection and verified business continuity plans.",
    visual: "/images/experience/backup-recovery.webp",
    deliverables: [
      "Automated daily database backups with verified transaction log archiving",
      "Point-in-time recovery (PITR) testing and recovery time verification",
      "Off-site geo-redundant snapshot storage and encryption",
      "Scheduled disaster recovery drills with documented recovery time actuals",
    ],
  },
  {
    id: "performance-tuning",
    title: "Workload Analysis & Performance Tuning",
    subtitle: "Identifying bottlenecks before they impact business transactions.",
    visual: "/images/experience/performance-tuning.webp",
    deliverables: [
      "Workload analysis via ST03N to isolate peak transaction response times",
      "Expensive SQL statement identification and index recommendation",
      "Buffer pool tuning, memory parameter optimization, and work process sizing",
      "Operating system and database parameter alignment with SAP SAPnotes",
    ],
  },
]

export function ServicesList() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-3">
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Operational Scope
            </span>
          </div>
          <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
            Comprehensive Technical Basis Deliverables
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Every engagement is governed by measurable SLAs, continuous telemetry from our Rajasthan operations facility, and dedicated escalation protocols.
          </p>
        </div>

        <div data-motion="staggerReveal" className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SERVICES.map((service, idx) => {
            return (
              <div
                key={service.id}
                id={service.id}
                className={`group p-4 sm:p-5 rounded-3xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-[border-color,box-shadow] text-left flex flex-col justify-between scroll-mt-24 ${idx === SERVICES.length - 1 ? "md:col-span-2" : ""}`}
              >
                <div className={idx === SERVICES.length - 1
                  ? "grid gap-4 space-y-0 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:items-start md:gap-x-6"
                  : "space-y-4"}>
                  <div className={`relative aspect-[16/8] w-full overflow-hidden rounded-2xl bg-surface-soft ${idx === SERVICES.length - 1 ? "md:row-span-2 md:aspect-auto md:h-full md:min-h-56" : ""}`}>
                    <Image
                      src={service.visual}
                      alt=""
                      fill
                      sizes="(max-width: 768px) 100vw, 48vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                    />
                    <span className="absolute right-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-bold text-muted-foreground/70 font-mono">
                      0{idx + 1}
                    </span>
                  </div>

                  <div className={idx === SERVICES.length - 1 ? "space-y-1 md:col-start-2 md:row-start-1" : "space-y-1"}>
                    <h3 className="text-base sm:text-lg font-bold text-ink group-hover:text-deep-blue transition-colors tracking-tight">
                      {service.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {service.subtitle}
                    </p>
                  </div>

                  <div className={`pt-2 border-t border-border/60 space-y-2 ${idx === SERVICES.length - 1 ? "md:col-start-2 md:row-start-2" : ""}`}>
                    {service.deliverables.map((item, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs">
                        <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="text-[11px] text-muted-foreground leading-snug">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-border/60 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground font-medium">
                    24x7 SLA Coverage
                  </span>
                  <Link
                    href={`/contact?service=${encodeURIComponent(service.id)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                  >
                    <span>Request Sizing</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
