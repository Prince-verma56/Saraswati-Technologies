import type { PermissionKey } from "./permissions"

export type AdminIconName =
  | "dashboard"
  | "pages"
  | "services"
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

export interface AdminNavItem {
  label: string
  href: string
  icon: AdminIconName
  /** Any one of these grants visibility. */
  permissions: PermissionKey[]
  /** Hidden when the Careers module is switched off. */
  module?: "careers"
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
      { label: "Product Pricing", href: "/admin/pricing", icon: "pricing", permissions: ["pricing.view"] },
      { label: "Currencies", href: "/admin/currencies", icon: "currencies", permissions: ["currencies.view"] },
      { label: "Case Studies", href: "/admin/case-studies", icon: "caseStudies", permissions: ["case_studies.view"] },
      { label: "Careers", href: "/admin/careers", icon: "careers", permissions: ["careers.view"], module: "careers" },
      { label: "Media Library", href: "/admin/media", icon: "media", permissions: ["media.view"] },
      { label: "SEO Management", href: "/admin/seo", icon: "seo", permissions: ["seo.view"] },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Enquiries", href: "/admin/enquiries", icon: "enquiries", permissions: ["enquiries.view"] },
      { label: "Company Information", href: "/admin/settings", icon: "company", permissions: ["contact_settings.view"] },
      { label: "Contact Details", href: "/admin/settings/contact", icon: "contact", permissions: ["contact_settings.view"] },
      { label: "Business Registration", href: "/admin/settings/business", icon: "registration", permissions: ["business_identity.view"] },
    ],
  },
  {
    label: "Infrastructure",
    items: [{ label: "System Health", href: "/admin/system-health", icon: "health", permissions: ["infrastructure.view"] }],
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
  const items = ADMIN_NAVIGATION.flatMap((group) => group.items)
  return items
    .filter((item) => (item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]
}
