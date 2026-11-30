import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "SAP Managed Services",
  description: "24x7x365 SAP technical Basis services, monitoring, upgrades, and implementation support.",
}

export default function ServicesPage() {
  return (
    <RoutePlaceholder
      title="SAP Managed & Technical Services"
      badge="Technical Services"
      description="End-to-end technical Basis support, proactive system monitoring, and SAP landscape migration assistance."
      targetPhase="Phase 06 (Secondary Public Pages)"
      highlights={[
        "Continuous 24x7x365 system telemetry, memory threshold, and disk I/O monitoring",
        "SAP Basis implementation, kernel updates, and Support Package Stacks (SPS) patching",
        "HANA database administration, backup management, and performance tuning",
        "Strict support scope: Basis administration only; no training or IMG functional customization",
      ]}
    />
  )
}
