import type { MediaCategory } from "@/lib/admin/validation/media"

/**
 * Existing images in /public that the managed content references by default.
 * The seed registers them in the media library as read-only "static" assets
 * (so usage tracking and alt-text management cover them), and the public site
 * uses these alt texts when no database is configured.
 */
export interface StaticAsset {
  path: string
  displayName: string
  altText: string
  category: MediaCategory
}

export const STATIC_ASSETS: StaticAsset[] = [
  { path: "/images/hero/HeroFinalImg.png", displayName: "Homepage hero render", altText: "Glass architectural building carrying the SAP logo, set on a reflective lake", category: "hero" },
  { path: "/images/hero/saraswati-technologies-social-preview.jpg", displayName: "Social share preview", altText: "SAP cloud hosting environment from the Saraswati Technologies homepage video", category: "banners" },
  { path: "/logos/SaraswatiTechLogo.png", displayName: "Saraswati Technologies logo", altText: "Saraswati Technologies", category: "company" },
  { path: "/images/company/about-office.png", displayName: "Office render", altText: "Illustrative render of a modern glass office building at dusk", category: "company" },
  { path: "/images/cta/cta-mountains.png", displayName: "Mountain horizon banner", altText: "", category: "banners" },
  { path: "/images/services/services-sap-glass.png", displayName: "Layered SAP glass visual", altText: "Layered glass SAP environment illustrating managed hosting", category: "services" },
  { path: "/images/experience/monitoring-operations.webp", displayName: "Monitoring operations", altText: "Operations engineer viewing a monitoring wall", category: "services" },
  { path: "/images/experience/dedicated-servers.webp", displayName: "Dedicated servers", altText: "Rows of enterprise servers in a data hall", category: "services" },
  { path: "/images/experience/landscape-migration.webp", displayName: "Landscape migration", altText: "Data streams flowing between server racks", category: "services" },
  { path: "/images/experience/server-maintenance.webp", displayName: "Server maintenance", altText: "Technician servicing server hardware", category: "services" },
  { path: "/images/experience/hana-database.webp", displayName: "HANA database", altText: "Illuminated cylindrical storage array", category: "services" },
  { path: "/images/experience/backup-recovery.webp", displayName: "Backup and recovery", altText: "Server units in a bright data hall", category: "services" },
  { path: "/images/experience/performance-tuning.webp", displayName: "Performance tuning", altText: "Cables and light trails across server racks", category: "services" },
  { path: "/images/experience/cloud-hosting.webp", displayName: "Cloud hosting", altText: "Cloud infrastructure supporting SAP workloads", category: "services" },
  { path: "/images/experience/infrastructure-security.webp", displayName: "Infrastructure security", altText: "Hardened enterprise infrastructure", category: "services" },
  { path: "/images/experience/remote-access.webp", displayName: "Remote access", altText: "Secure remote access to enterprise systems", category: "services" },
]

const BY_PATH = new Map(STATIC_ASSETS.map((asset) => [asset.path, asset]))

export function staticAssetAlt(path: string): string {
  return BY_PATH.get(path)?.altText ?? ""
}
