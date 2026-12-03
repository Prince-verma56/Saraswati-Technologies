"use client"

import * as React from "react"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { Activity, ChevronDown, Cpu, FileCheck, Globe2, HardDrive, Info, Lock, Server, Shield } from "lucide-react"
import { cn } from "@/lib/utils"

interface ProductSpecsProps {
  product: CatalogueProduct
}

/**
 * Minimal specification sheet: eight label → value pairs by default, with the
 * longer explanations revealed together by one "Details" toggle. The scope
 * boundary is condensed into a single line under the sheet.
 */
export function ProductSpecs({ product }: ProductSpecsProps) {
  const [showDetails, setShowDetails] = React.useState(false)
  const isCloud = product.deployment === "Cloud"

  const specs = [
    {
      icon: Server,
      label: "Deployment",
      value: `${product.deployment} infrastructure`,
      detail: isCloud
        ? "Multi-cloud hosting (AWS/Azure/GCP enterprise instances) with high-availability clustering."
        : "Dedicated bare-metal on-premises rack hardware optimized for sustained SAP I/O workloads.",
    },
    {
      icon: Cpu,
      label: "Solution family",
      value: product.category,
      detail: "Verified enterprise package with pre-configured Basis kernel and landscape components.",
    },
    {
      icon: Activity,
      label: "Support",
      value: "24x7x365 Basis administration",
      detail: "Continuous system telemetry, kernel patching, memory monitoring and dump analysis. Excludes IMG functional configuration.",
    },
    {
      icon: Globe2,
      label: "Access",
      value: "Secure remote SAP GUI & RDP",
      detail: "SSL-encrypted tunnel access with dedicated user credentials and low-latency routing.",
    },
    {
      icon: HardDrive,
      label: "Backup",
      value: "Automated daily snapshots",
      detail: "Off-site encrypted backups with point-in-time recovery and disaster recovery procedures.",
    },
    {
      icon: FileCheck,
      label: "Licensing",
      value: "SAP NCL guideline compliance",
      detail: "Charges cover technical infrastructure, server hosting and Basis administration services.",
    },
    {
      icon: Shield,
      label: "Security",
      value: "Enterprise firewall & isolation",
      detail: "Role-based network segmentation, intrusion prevention and operating-system hardening.",
    },
    {
      icon: Lock,
      label: "Availability",
      value: "99.9% infrastructure uptime SLA",
      detail: "Proactive NOC monitoring from our Rajasthan operations facility with immediate incident response.",
    },
  ]

  return (
    <section
      aria-labelledby="specs-heading"
      data-motion="softReveal"
      className="rounded-[1.75rem] border border-[#dfe7f6] bg-white/85 p-5 shadow-[0_1px_2px_rgba(16,43,117,0.04),0_18px_40px_-32px_rgba(16,43,117,0.35)] sm:p-7"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-eyebrow text-primary">Specifications</p>
          <h2 id="specs-heading" className="mt-2 text-xl font-bold tracking-[-0.02em] text-ink sm:text-[1.375rem]">
            What&apos;s included
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowDetails((value) => !value)}
          aria-expanded={showDetails}
          aria-controls="spec-sheet"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#dfe7f6] bg-white px-3.5 text-xs font-semibold text-ink transition-colors duration-300 hover:border-primary/35 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {showDetails ? "Hide details" : "Show details"}
          <ChevronDown className={cn("size-3.5 transition-transform duration-300", showDetails && "rotate-180")} />
        </button>
      </div>

      <dl id="spec-sheet" className="mt-5 grid gap-x-8 sm:grid-cols-2">
        {specs.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="flex gap-3.5 border-t border-[#e8eef9] py-3.5">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-primary">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{item.label}</dt>
                <dd className="mt-0.5 text-[14px] font-semibold leading-snug text-ink">{item.value}</dd>
                <dd
                  aria-hidden={!showDetails}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-out-expo)] motion-reduce:transition-none",
                    showDetails ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  <p className="overflow-hidden pt-1 text-[12.5px] leading-relaxed text-body/80">{item.detail}</p>
                </dd>
              </div>
            </div>
          )
        })}
      </dl>

      <p className="mt-3 flex items-start gap-2.5 rounded-2xl bg-[#f3f7ff] px-4 py-3 text-[12.5px] leading-relaxed text-body">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span>
          <strong className="font-semibold text-ink">Scope:</strong> technical Basis administration only — server uptime, OS
          maintenance, kernel upgrades and database integrity. No SAP training, functional IMG consulting or end-user workflow
          customization.
        </span>
      </p>
    </section>
  )
}
