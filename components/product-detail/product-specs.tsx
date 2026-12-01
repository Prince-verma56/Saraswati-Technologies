import * as React from "react"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import {
  Server,
  Shield,
  Activity,
  HardDrive,
  Cpu,
  Lock,
  Globe2,
  FileCheck,
} from "lucide-react"

interface ProductSpecsProps {
  product: CatalogueProduct
}

export function ProductSpecs({ product }: ProductSpecsProps) {
  const isCloud = product.deployment === "Cloud"

  const specs = [
    {
      icon: Server,
      label: "Deployment Architecture",
      value: `${product.deployment} Infrastructure Environment`,
      detail: isCloud
        ? "Multi-cloud hosting (AWS/Azure/GCP enterprise instances) with high-availability clustering"
        : "Dedicated bare-metal on-premises rack hardware optimized for sustained SAP I/O workloads",
    },
    {
      icon: Cpu,
      label: "Solution Family",
      value: product.category,
      detail: "Verified enterprise package with pre-configured Basis kernel and landscape components",
    },
    {
      icon: Activity,
      label: "Technical Support Scope",
      value: "24x7x365 Basis Technical Administration",
      detail: "Continuous system telemetry, kernel patching, memory monitoring, and dump analysis. (Excludes IMG functional configuration)",
    },
    {
      icon: Globe2,
      label: "Access Protocol",
      value: "Secure Remote SAP GUI & RDP",
      detail: "High-performance SSL encrypted tunnel access with dedicated user credentials and low-latency routing",
    },
    {
      icon: HardDrive,
      label: "Backup & Recovery Routine",
      value: "Automated Daily Snapshots",
      detail: "Off-site encrypted backups with point-in-time recovery capabilities and disaster recovery procedures",
    },
    {
      icon: FileCheck,
      label: "Licensing Framework",
      value: "SAP NCL Guideline Compliance",
      detail: "Charges cover technical infrastructure, server hosting, and Basis administration services",
    },
    {
      icon: Shield,
      label: "Security Hardening",
      value: "Enterprise Firewall & Isolation",
      detail: "Role-based network segmentation, intrusion prevention, and operating system security hardening",
    },
    {
      icon: Lock,
      label: "Availability Commitment",
      value: "99.9% Infrastructure Uptime SLA",
      detail: "Proactive NOC monitoring from our Rajasthan operations facility with immediate incident response",
    },
  ]

  return (
    <div className="space-y-6">
      <div className="border-b border-border/80 pb-3">
        <h3 className="text-lg font-bold text-ink tracking-tight">
          System Specifications & Infrastructure Scope
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Standard operational configurations provisioned for {product.title}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {specs.map((item, idx) => {
          const Icon = item.icon
          return (
            <div
              key={idx}
              className="p-4 rounded-2xl border border-border/70 bg-white shadow-2xs hover:border-primary/30 transition-colors flex gap-3.5"
            >
              <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Icon className="size-4" />
              </div>
              <div className="space-y-1 text-left">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  {item.label}
                </span>
                <p className="text-xs font-bold text-ink">{item.value}</p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Scope Disclaimer Reminder Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
        <Shield className="size-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 space-y-0.5">
          <p className="font-bold">Basis Support Boundary Notice</p>
          <p className="text-[11px] text-amber-900/90 leading-relaxed">
            Saraswati Technologies manages server uptime, OS maintenance, kernel upgrades, and database integrity. Support is strictly technical Basis administration; we do not provide SAP training, functional IMG consulting, or end-user workflow customization.
          </p>
        </div>
      </div>
    </div>
  )
}
