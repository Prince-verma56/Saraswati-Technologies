import type { PermissionKey } from "./permissions"

export type AdminIconName =
  | "dashboard"
  | "analytics"
  | "live"
  | "sections"
  | "clicks"
  | "funnel"
  | "sources"
  | "devices"
  | "payments"
  | "pages"
  | "services"
  | "products"
  | "pricing"
  | "caseStudies"
  | "careers"
  | "media"
  | "seo"
  | "enquiries"
  | "users"
  | "roles"
  | "audit"
  | "company"
  | "contact"
  | "system"
  | "registration"
  | "health"
  | "currencies"
  | "coupons"
  | "email"
  | "downloads"
  | "guides"

export interface AdminNavItem {
  label: string
  href: string
  icon: AdminIconName
  /** Any one of these grants visibility. */
  permissions: PermissionKey[]
  /** Hidden when the Careers module is switched off. */
  module?: "careers"
  /**
   * Extra path prefixes this item owns. Used where one section spans more than
   * one route — the pricing editor is part of Products, not a section of its
   * own — so the sidebar highlight and the header title stay correct there.
   */
  alsoMatches?: string[]
}

export interface AdminNavGroup {
  label: string
  items: AdminNavItem[]
}

export const ADMIN_NAVIGATION: AdminNavGroup[] = [
  { label: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: "dashboard", permissions: ["dashboard.view"] }] },
  {
    label: "Website",
    items: [
      { label: "Page Content", href: "/admin/content", icon: "pages", permissions: ["content.view"] },
      { label: "Services", href: "/admin/services", icon: "services", permissions: ["services.view"] },
      /**
       * One product surface. Identity, media and display live here; the
       * commercial layer keeps its own editor at /admin/pricing/[slug], which
       * this list links to, so pricing is never reimplemented in two places.
       */
      { label: "Products", href: "/admin/products", icon: "products", permissions: ["products.view", "pricing.view"], alsoMatches: ["/admin/pricing"] },
      { label: "Currencies", href: "/admin/currencies", icon: "currencies", permissions: ["currencies.view"] },
      { label: "Coupons", href: "/admin/coupons", icon: "coupons", permissions: ["coupons.view"] },
      { label: "Case Studies", href: "/admin/case-studies", icon: "caseStudies", permissions: ["case_studies.view"] },
      { label: "Careers", href: "/admin/careers", icon: "careers", permissions: ["careers.view"], module: "careers" },
      { label: "Media Library", href: "/admin/media", icon: "media", permissions: ["media.view"] },
      { label: "SEO Management", href: "/admin/seo", icon: "seo", permissions: ["seo.view"] },
    ],
  },
  {
    label: "Software & Downloads",
    items: [
      { label: "Software Packages", href: "/admin/downloads", icon: "downloads", permissions: ["downloads.view"] },
      { label: "Installation Guides", href: "/admin/downloads/guides", icon: "guides", permissions: ["download_documents.view"] },
    ],
  },
  {
    label: "Analytics & Insights",
    items: [
      { label: "Overview", href: "/admin/analytics", icon: "analytics", permissions: ["analytics.view"] },
      { label: "Live Visitors", href: "/admin/analytics/live", icon: "live", permissions: ["analytics.view"] },
      { label: "Traffic & Sources", href: "/admin/analytics/sources", icon: "sources", permissions: ["analytics.view"] },
      { label: "Pages Performance", href: "/admin/analytics/pages", icon: "pages", permissions: ["analytics.view"] },
      { label: "Section Engagement", href: "/admin/analytics/sections", icon: "sections", permissions: ["analytics.view"] },
      { label: "Click Analytics", href: "/admin/analytics/clicks", icon: "clicks", permissions: ["analytics.view"] },
      { label: "Product Analytics", href: "/admin/analytics/products", icon: "products", permissions: ["analytics.view"] },
      { label: "Software Downloads", href: "/admin/analytics/downloads", icon: "downloads", permissions: ["analytics.view"] },
      { label: "Conversion Funnel", href: "/admin/analytics/funnel", icon: "funnel", permissions: ["analytics.view"] },
      { label: "Visitor Devices", href: "/admin/analytics/devices", icon: "devices", permissions: ["analytics.view"] },
      { label: "Analytics Settings", href: "/admin/analytics/settings", icon: "system", permissions: ["analytics.manage"] },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Enquiries", href: "/admin/enquiries", icon: "enquiries", permissions: ["enquiries.view"] },
      { label: "E-mail", href: "/admin/email", icon: "email", permissions: ["email.view"] },
      { label: "Company Information", href: "/admin/settings", icon: "company", permissions: ["contact_settings.view"] },
      { label: "Contact Details", href: "/admin/settings/contact", icon: "contact", permissions: ["contact_settings.view"] },
      { label: "Business Registration", href: "/admin/settings/business", icon: "registration", permissions: ["business_identity.view"] },
    ],
  },
  {
    label: "Infrastructure",
    items: [
      { label: "System Health", href: "/admin/system-health", icon: "health", permissions: ["infrastructure.view"] },
      { label: "Payment Readiness", href: "/admin/settings/payments", icon: "payments", permissions: ["payments.view"] },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Users", href: "/admin/users", icon: "users", permissions: ["users.view"] },
      { label: "Roles & Permissions", href: "/admin/roles", icon: "roles", permissions: ["roles.view"] },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: "audit", permissions: ["audit_logs.view"] },
      { label: "System Settings", href: "/admin/settings/system", icon: "system", permissions: ["system_settings.view"] },
    ],
  },
]

/** Section title for the header, from the longest matching nav href. */
export function sectionForPath(pathname: string): AdminNavItem | undefined {
  const covers = (prefix: string) => (prefix === "/admin" ? pathname === "/admin" : pathname === prefix || pathname.startsWith(`${prefix}/`))
  return ADMIN_NAVIGATION.flatMap((group) => group.items)
    .filter((item) => covers(item.href) || (item.alsoMatches ?? []).some(covers))
    .sort((a, b) => b.href.length - a.href.length)[0]
}
