/**
 * Turning internal identifiers into something a person reads.
 *
 * `product.sap-s-4hana-2025-with-fiori-faa.add-to-bag` is the right key for a
 * database and the wrong thing to put in front of an owner. Every report
 * stores a human label alongside the id — written by the markup that declared
 * the element — and that label is what should be shown. This is the fallback
 * for the cases where it is missing, and the place where the house style for
 * these names lives.
 */

/** Words that should keep their own capitalisation. */
const PROPER: Record<string, string> = {
  sap: "SAP",
  cta: "CTA",
  whatsapp: "WhatsApp",
  paypal: "PayPal",
  razorpay: "Razorpay",
  hana: "HANA",
  btp: "BTP",
  erp: "ERP",
  crm: "CRM",
  ui: "UI",
  faq: "FAQ",
  id: "ID",
}

function titleCase(value: string): string {
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => PROPER[word.toLowerCase()] ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/**
 * The name to show for a tracked element or section.
 *
 * The stored label wins, always: it is what the page itself called the thing,
 * which is what the visitor saw. The identifier is only consulted when no
 * label was recorded.
 */
export function displayName(id: string, label?: string | null): string {
  const trimmed = (label ?? "").trim()
  if (trimmed) return trimmed
  if (!id) return "Untitled"

  // `home.featured-products` → "Featured Products"
  // `product.sap-hana.add-to-bag` → "Add To Bag"
  const parts = id.split(".")
  return titleCase(parts[parts.length - 1] ?? id)
}

/**
 * Where it lives, in words rather than a path.
 *
 * `/products/sap-s-4hana` is precise and unfriendly; "SAP S/4HANA" is what the
 * owner calls it. The path is still shown as secondary detail where it helps
 * somebody find the page.
 */
export function pageName(path: string, title?: string | null): string {
  const clean = (title ?? "").split(" | ")[0]?.trim()
  if (clean) return clean

  if (!path || path === "/") return "Homepage"
  const segments = path.split("/").filter(Boolean)
  if (segments.length === 0) return "Homepage"

  const last = segments[segments.length - 1]!
  if (last.startsWith(":")) return titleCase(segments[segments.length - 2] ?? last)
  return titleCase(last)
}

/**
 * Which family an interaction belongs to, for the breakdown chart.
 *
 * Grouped by what the visitor was doing rather than by the event name, so the
 * chart answers "where does interest go?" instead of restating the taxonomy.
 */
export type InteractionFamily = "Navigation" | "Products" | "Calls to action" | "Bag" | "Checkout" | "Downloads"

export function interactionFamily(type: string, targetId: string): InteractionFamily {
  if (type === "product_view" || type === "product_config_change") return "Products"
  if (type === "cart_add" || type === "cart_remove" || type === "cart_view") return "Bag"
  if (type === "checkout_start" || type === "payment_method_select") return "Checkout"
  if (type === "download_request" || type === "download_redirect" || type === "document_open" || type === "document_download") return "Downloads"
  if (type === "page_view") return "Navigation"
  // A marked CTA that sits on a product is still a product interaction.
  if (targetId.startsWith("product.")) return "Products"
  if (targetId.startsWith("downloads.")) return "Downloads"
  return "Calls to action"
}
