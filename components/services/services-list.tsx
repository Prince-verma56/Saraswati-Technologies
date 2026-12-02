import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { ServicesIndex } from "@/components/services/services-index"
import { cn } from "@/lib/utils"

type Layout = "feature" | "split" | "split-reverse" | "process" | "spec"

interface Service {
  id: string
  label: string
  title: string
  summary: string
  visual: string
  visualAlt: string
  layout: Layout
  deliverables: string[]
  /** Ordered stages for process layouts. */
  steps?: { title: string; text: string }[]
}

const SERVICES: Service[] = [
  {
    id: "monitoring-telemetry",
    label: "System monitoring",
    title: "System monitoring & proactive alerting",
    summary: "Continuous visibility across the application, database and operating-system layers of your hosted SAP systems.",
    visual: "/images/experience/monitoring-operations.webp",
    visualAlt: "Operations engineer viewing a monitoring wall",
    layout: "feature",
    deliverables: [
      "CPU, memory and buffer utilisation monitoring",
      "Short-dump (ST22) and lock-entry (SM12) alerting",
      "Background job (SM37) and update (SM13) monitoring",
      "File-system and disk threshold alerts",
    ],
  },
  {
    id: "basis-administration",
    label: "Basis administration",
    title: "Core SAP Basis administration",
    summary: "Day-to-day technical administration that keeps each landscape secure, consistent and usable for your team.",
    visual: "/images/experience/dedicated-servers.webp",
    visualAlt: "Rows of enterprise servers in a data hall",
    layout: "split",
    deliverables: [
      "User administration, roles and authorisation checks",
      "Spool and output-device configuration (SPAD)",
      "Transport management (CTS / TMS)",
      "Client copies, exports and non-production refreshes",
    ],
  },
  {
    id: "landscape-migration",
    label: "Landscape migration",
    title: "Landscape migration & cloud onboarding",
    summary: "Moving SAP systems between on-premises and cloud infrastructure in planned, verifiable stages.",
    visual: "/images/experience/landscape-migration.webp",
    visualAlt: "Data streams flowing between server racks",
    layout: "process",
    deliverables: [],
    steps: [
      { title: "Assess", text: "Review the current landscape, versions and dependencies." },
      { title: "Size", text: "Plan cloud or server sizing and the target blueprint." },
      { title: "Migrate", text: "Homogeneous or heterogeneous system copy; DMO with SUM for HANA moves." },
      { title: "Validate", text: "Post-migration parameter and consistency checks." },
      { title: "Hypercare", text: "Go-live support while users settle in." },
    ],
  },
  {
    id: "kernel-patching",
    label: "Kernel & SPS",
    title: "Kernel upgrades & support package stacks",
    summary: "Keeping SAP systems current and patched, with changes rehearsed before they reach your working system.",
    visual: "/images/experience/server-maintenance.webp",
    visualAlt: "Technician servicing server hardware",
    layout: "process",
    deliverables: [],
    steps: [
      { title: "Rehearse", text: "Apply the change to a sandbox copy first." },
      { title: "Plan rollback", text: "Agree the maintenance window and a rollback path." },
      { title: "Apply", text: "Kernel updates and SPS via Software Update Manager (SUM)." },
      { title: "Verify", text: "Compatibility checks and relevant SAP Security Notes." },
    ],
  },
  {
    id: "hana-administration",
    label: "HANA administration",
    title: "SAP HANA database administration",
    summary: "Care for the in-memory database underneath your SAP applications.",
    visual: "/images/experience/hana-database.webp",
    visualAlt: "Illuminated cylindrical storage array",
    layout: "spec",
    deliverables: [
      "Memory management, delta merges and column-store health",
      "HANA System Replication configuration",
      "HANA Cockpit / Studio administration and trace analysis",
      "Persistence and storage configuration",
    ],
  },
  {
    id: "backup-dr",
    label: "Backup & recovery",
    title: "Backup & recovery",
    summary: "Scheduled backups and practised restores so project data stays recoverable.",
    visual: "/images/experience/backup-recovery.webp",
    visualAlt: "Server units in a bright data hall",
    layout: "split-reverse",
    deliverables: [
      "Scheduled database backups with log archiving",
      "Point-in-time recovery testing",
      "Backup retention agreed per engagement",
      "Documented restore procedures",
    ],
  },
  {
    id: "performance-tuning",
    label: "Performance tuning",
    title: "Workload analysis & performance tuning",
    summary: "Finding bottlenecks before they slow down the people using the system.",
    visual: "/images/experience/performance-tuning.webp",
    visualAlt: "Cables and light trails across server racks",
    layout: "split",
    deliverables: [
      "Workload analysis with ST03N",
      "Expensive SQL identification and index recommendations",
      "Buffer, memory and work-process tuning",
      "Parameter alignment with relevant SAP Notes",
    ],
  },
]

function Deliverables({ items, dark = false }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-sm leading-relaxed">
          <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", dark ? "bg-white/15 text-white" : "bg-primary/10 text-primary")}>
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className={dark ? "text-white/80" : "text-body"}>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function ChapterHeader({ service, index, dark = false }: { service: Service; index: number; dark?: boolean }) {
  return (
    <div>
      <p className={cn("font-mono text-xs font-semibold", dark ? "text-[#8fb6ff]" : "text-primary")}>
        {String(index + 1).padStart(2, "0")} / {String(SERVICES.length).padStart(2, "0")}
      </p>
      <h3 data-motion="lines" className={cn("text-subsection mt-3", dark ? "text-white" : "text-ink")}>
        {service.title}
      </h3>
      <p className={cn("mt-3 max-w-xl text-[15px] leading-relaxed", dark ? "text-white/70" : "text-body")}>{service.summary}</p>
    </div>
  )
}

function EnquireLink({ id, dark = false }: { id: string; dark?: boolean }) {
  return (
    <Link
      href={`/contact?service=${encodeURIComponent(id)}`}
      className={cn("group mt-7 inline-flex items-center gap-2 text-sm font-bold", dark ? "text-white" : "text-ink hover:text-primary")}
    >
      Discuss this service
      <span className={cn("flex size-8 items-center justify-center rounded-full transition-[background-color,transform] duration-300 group-hover:translate-x-0.5", dark ? "bg-white text-brand-night" : "bg-ink text-white group-hover:bg-primary")}>
        <ArrowRight className="size-3.5" />
      </span>
    </Link>
  )
}

function Chapter({ service, index }: { service: Service; index: number }) {
  const media = (className: string, sizes: string) => (
    <div data-motion="clipReveal" className={cn("relative overflow-hidden rounded-[1.5rem] bg-brand-mist", className)}>
      <Image src={service.visual} alt={service.visualAlt} fill sizes={sizes} className="object-cover" />
    </div>
  )

  if (service.layout === "feature") {
    return (
      <div>
        {media("aspect-[16/8]", "(max-width: 1024px) 100vw, 60vw")}
        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ChapterHeader service={service} index={index} />
          <div className="xl:pt-8">
            <Deliverables items={service.deliverables} />
            <EnquireLink id={service.id} />
          </div>
        </div>
      </div>
    )
  }

  if (service.layout === "process" && service.steps) {
    return (
      <div className="rounded-[1.75rem] border border-border/80 bg-white p-6 sm:p-8">
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_12rem]">
          <ChapterHeader service={service} index={index} />
          {media("hidden aspect-square md:block", "12rem")}
        </div>
        <ol data-motion="staggerReveal" className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
          {service.steps.map((step, stepIndex) => (
            <li key={step.title} className="relative rounded-2xl bg-brand-mist/80 p-4">
              <span className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-bold text-white">
                  {stepIndex + 1}
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-primary/40 to-transparent" />
              </span>
              <span className="mt-3 block text-[15px] font-bold text-ink">{step.title}</span>
              <span className="mt-1 block text-[13px] leading-relaxed text-body/90">{step.text}</span>
            </li>
          ))}
        </ol>
        <EnquireLink id={service.id} />
      </div>
    )
  }

  if (service.layout === "spec") {
    return (
      <div className="relative overflow-hidden rounded-[1.75rem] bg-brand-night p-6 sm:p-8">
        <div aria-hidden="true" className="absolute -right-20 -top-20 size-80 rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.35),transparent)]" />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div>
            <ChapterHeader service={service} index={index} dark />
            <div className="mt-8">
              <Deliverables items={service.deliverables} dark />
            </div>
            <EnquireLink id={service.id} dark />
          </div>
          {media("aspect-[4/5] lg:aspect-auto lg:h-full", "(max-width: 1024px) 100vw, 14rem")}
        </div>
      </div>
    )
  }

  const reverse = service.layout === "split-reverse"
  return (
    <div className="grid items-center gap-8 md:grid-cols-2">
      <div className={cn(reverse && "md:order-2")}>{media("aspect-[4/3.4]", "(max-width: 768px) 100vw, 30vw")}</div>
      <div>
        <ChapterHeader service={service} index={index} />
        <div className="mt-6">
          <Deliverables items={service.deliverables} />
        </div>
        <EnquireLink id={service.id} />
      </div>
    </div>
  )
}

export function ServicesList() {
  return (
    <section className="section-y" aria-labelledby="services-scope-heading">
      <Container>
        <SectionHeading
          eyebrow="Operational scope"
          id="services-scope-heading"
          title="What our Basis team takes care of"
          description="Seven areas of technical work, delivered for the SAP systems we host for you."
        />

        <div className="mt-12 grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-14">
          <aside className="sticky top-24 hidden self-start lg:block">
            <ServicesIndex items={SERVICES.map(({ id, label }) => ({ id, label }))} />
          </aside>
          <div className="min-w-0 space-y-16 sm:space-y-20">
            {SERVICES.map((service, index) => (
              <article key={service.id} id={service.id} className="scroll-mt-28">
                <Chapter service={service} index={index} />
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
