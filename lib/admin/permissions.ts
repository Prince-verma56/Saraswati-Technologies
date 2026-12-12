/**
 * Permission catalogue: the single definition of every resource and the actions
 * that apply to it. Shared by server-side enforcement, the seed, the role matrix
 * UI and the permission-aware navigation. UI checks are cosmetic only — every
 * server action and route handler re-checks on the server.
 */

export const PERMISSION_ACTIONS = ["view", "create", "edit", "delete", "publish", "export", "manage"] as const
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number]

interface ResourceDefinition {
  label: string
  description: string
  actions: readonly PermissionAction[]
  /** Security-sensitive: only a Super Admin can grant these permissions. */
  sensitive?: boolean
}

export const PERMISSION_RESOURCES = {
  dashboard: {
    label: "Dashboard",
    description: "Operational overview and metrics.",
    actions: ["view"],
  },
  content: {
    label: "Page Content",
    description: "Structured public-page sections, drafts and revisions.",
    actions: ["view", "edit", "publish"],
  },
  services: {
    label: "Services",
    description: "Service catalogue entries and their public detail pages.",
    actions: ["view", "create", "edit", "delete", "publish"],
  },
  products: {
    label: "Products",
    description: "Catalogue product identity, media, configuration and where each product appears on the site.",
    actions: ["view", "create", "edit", "delete", "publish"],
  },
  pricing: {
    label: "Product Pricing",
    description: "Commercial information shown on product cards, detail pages and the cart.",
    actions: ["view", "edit"],
  },
  coupons: {
    label: "Coupons",
    description: "Discount codes, their eligibility rules, validity window and redemption limits.",
    actions: ["view", "create", "edit", "delete"],
  },
  email: {
    label: "E-mail",
    description: "Transactional e-mail templates, the delivery log and test sends.",
    actions: ["view", "edit", "manage"],
  },
  downloads: {
    label: "Software & Downloads",
    description:
      "Downloadable software packages, their versions and the external file links they point at. Publishing one puts a download button on the public site.",
    actions: ["view", "create", "edit", "delete", "publish"],
  },
  download_documents: {
    label: "Installation Documents",
    description:
      "Installation guides and other PDFs, their uploaded files and — because a setup guide can carry one customer's connection details — who is allowed to read each one.",
    actions: ["view", "create", "edit", "delete", "publish"],
    sensitive: true,
  },
  case_studies: {
    label: "Case Studies",
    description: "Client case studies and galleries.",
    actions: ["view", "create", "edit", "delete", "publish"],
  },
  careers: {
    label: "Careers",
    description: "Job listings and their application windows.",
    actions: ["view", "create", "edit", "delete", "publish"],
  },
  enquiries: {
    label: "Enquiries",
    description: "Contact-form submissions, notes and status.",
    actions: ["view", "edit", "delete", "export"],
  },
  media: {
    label: "Media Library",
    description: "Uploaded images, alt text and usage references.",
    actions: ["view", "create", "edit", "delete"],
  },
  seo: {
    label: "SEO",
    description: "Page metadata, canonical URLs and indexing controls.",
    actions: ["view", "edit"],
  },
  contact_settings: {
    label: "Company & Contact",
    description: "Company information and contact details used site-wide.",
    actions: ["view", "edit"],
  },
  currencies: {
    label: "Currencies",
    description: "Display currencies, exchange rates and their publication. Rates change what visitors are shown.",
    actions: ["view", "edit", "publish"],
  },
  analytics: {
    label: "Analytics & Insights",
    description:
      "Anonymous visitor reports: traffic, pages, section engagement, clicks, products and the conversion funnel. Settings and exports are separate actions.",
    actions: ["view", "export", "manage"],
  },
  payments: {
    label: "Payment Readiness",
    description:
      "Gateway, webhook, currency and tax readiness for taking real payments. Read-only: credentials and the live-payment switches live in the server environment and cannot be changed from the panel.",
    actions: ["view"],
    sensitive: true,
  },
  infrastructure: {
    label: "Infrastructure",
    description: "Live health of the database, cache and platform services. Read-only.",
    actions: ["view"],
    sensitive: true,
  },
  business_identity: {
    label: "Business Registration",
    description: "Statutory registration identifiers, their internal review state and their public visibility.",
    actions: ["view", "edit", "manage"],
    sensitive: true,
  },
  users: {
    label: "Administrators",
    description: "Administrator accounts, invitations, suspension and sessions.",
    actions: ["view", "create", "edit", "manage"],
    sensitive: true,
  },
  roles: {
    label: "Roles & Permissions",
    description: "Role definitions and the permission matrix.",
    actions: ["view", "create", "edit", "delete"],
    sensitive: true,
  },
  audit_logs: {
    label: "Audit Logs",
    description: "Append-only history of sensitive actions.",
    actions: ["view", "export"],
    sensitive: true,
  },
  system_settings: {
    label: "System Settings",
    description: "Module switches and platform configuration.",
    actions: ["view", "edit"],
    sensitive: true,
  },
} as const satisfies Record<string, ResourceDefinition>

export type PermissionResource = keyof typeof PERMISSION_RESOURCES

type ActionsOf<R extends PermissionResource> = (typeof PERMISSION_RESOURCES)[R]["actions"][number]
export type PermissionKey = {
  [R in PermissionResource]: `${R}.${ActionsOf<R>}`
}[PermissionResource]

export const ACTION_LABELS: Record<PermissionAction, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  publish: "Publish",
  export: "Export",
  manage: "Manage",
}

export interface PermissionDefinition {
  key: PermissionKey
  resource: PermissionResource
  action: PermissionAction
  description: string
  sensitive: boolean
}

export const ALL_PERMISSIONS: PermissionDefinition[] = (
  Object.entries(PERMISSION_RESOURCES) as [PermissionResource, ResourceDefinition][]
).flatMap(([resource, definition]) =>
  definition.actions.map((action) => ({
    key: `${resource}.${action}` as PermissionKey,
    resource,
    action,
    description: `${ACTION_LABELS[action]} ${definition.label.toLowerCase()}`,
    sensitive: Boolean(definition.sensitive),
  }))
)

const PERMISSION_KEY_SET = new Set<string>(ALL_PERMISSIONS.map((permission) => permission.key))

export function isPermissionKey(value: string): value is PermissionKey {
  return PERMISSION_KEY_SET.has(value)
}

export function isSensitivePermission(key: PermissionKey): boolean {
  const resource = key.split(".")[0] as PermissionResource
  return Boolean((PERMISSION_RESOURCES[resource] as ResourceDefinition).sensitive)
}

/** Stable keys of the two system roles created by the seed. */
export const SUPER_ADMIN_ROLE_KEY = "super_admin"
export const EDITOR_ROLE_KEY = "editor"

/**
 * Initial Editor permissions. A Super Admin can change them in the role matrix;
 * the seed applies them only when the Editor role is first created.
 */
export const DEFAULT_EDITOR_PERMISSIONS: PermissionKey[] = [
  "dashboard.view",
  "content.view",
  "content.edit",
  "content.publish",
  "services.view",
  "services.create",
  "services.edit",
  "services.publish",
  "products.view",
  "products.create",
  "products.edit",
  "products.publish",
  "pricing.view",
  "currencies.view",
  "downloads.view",
  "downloads.create",
  "downloads.edit",
  "download_documents.view",
  "case_studies.view",
  "case_studies.create",
  "case_studies.edit",
  "case_studies.publish",
  "careers.view",
  "careers.create",
  "careers.edit",
  "careers.publish",
  "enquiries.view",
  "enquiries.edit",
  "media.view",
  "media.create",
  "media.edit",
  "seo.view",
  "seo.edit",
  "contact_settings.view",
]

/** Narrow, serialisable view of the signed-in administrator's capabilities. */
export interface PermissionSnapshot {
  isSuperAdmin: boolean
  permissions: PermissionKey[]
}

export function hasPermission(snapshot: PermissionSnapshot, key: PermissionKey): boolean {
  return snapshot.isSuperAdmin || snapshot.permissions.includes(key)
}
