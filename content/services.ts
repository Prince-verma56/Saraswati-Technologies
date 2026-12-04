/**
 * Verified service chapters shown on /services. This is the built-in content:
 * the database seed imports it into the Services module, and the public page
 * falls back to it only when no database is configured.
 */
export type ServiceLayout = "feature" | "split" | "split-reverse" | "process" | "spec"

import type { ServicePricing } from "@/lib/pricing/types"

export interface ServiceChapter {
  id: string
  label: string
  title: string
  summary: string
  visual: string
  visualAlt: string
  layout: ServiceLayout
  deliverables: string[]
  /** Ordered stages for process layouts. */
  steps?: { title: string; text: string }[]
  /** Public detail page, when the service is published in the admin. */
  detailHref?: string
  /**
   * Commercial information from the Services module. No fixed service fee is
   * published, so the built-in chapters below carry none and every service
   * invites an enquiry until the business verifies a figure.
   */
  pricing?: ServicePricing
}

export const SERVICES: ServiceChapter[] = [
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
