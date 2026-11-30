/**
 * Centralized Route Map & Canonical Paths for Saraswati Technologies rebuild.
 * Compliant with `brain/01-source-audit/ROUTE_INVENTORY.md`.
 */

export const ROUTES = {
  // Public Marketing & Solution routes
  HOME: "/",
  SOLUTIONS: "/solutions",
  SERVICES: "/services",
  ABOUT: "/about",
  CONTACT: "/contact",
  REVIEWS: "/reviews",

  // Product Catalogue routes
  PRODUCTS: "/products",
  PRODUCT_CLOUD_SERVERS: "/products/category/cloud-servers",
  PRODUCT_ON_PREM_SERVERS: "/products/category/on-premises-servers",
  PRODUCT_DETAIL: (slug: string) => `/products/${slug}`,
  SEARCH: "/search",

  // Customer Commerce routes (frontend UI prototype)
  CART: "/cart",
  CHECKOUT: "/checkout",
  ACCOUNT: "/account",
  ACCOUNT_FAVORITES: "/account/favorites",
  ACCOUNT_ORDERS: "/account/orders",

  // Policies
  POLICY: (slug: string) => `/policies/${slug}`,

  // Admin Panel (separate shell)
  ADMIN: "/admin",
  ADMIN_LOGIN: "/admin/login",
  ADMIN_PRODUCTS: "/admin/products",
  ADMIN_PRODUCTS_NEW: "/admin/products/new",
  ADMIN_PRODUCT_EDIT: (id: string) => `/admin/products/${id}/edit`,
  ADMIN_CATEGORIES: "/admin/categories",
  ADMIN_ORDERS: "/admin/orders",
  ADMIN_CUSTOMERS: "/admin/customers",
  ADMIN_QUOTE_REQUESTS: "/admin/quote-requests",
  ADMIN_TESTIMONIALS: "/admin/testimonials",
  ADMIN_CONTENT: "/admin/content",
  ADMIN_MEDIA: "/admin/media",
  ADMIN_SETTINGS: "/admin/settings",

  // Developer Showcase
  SHOWCASE: "/showcase",
} as const

/**
 * Legacy URL mapping for 301 redirects and backwards compatibility.
 * Sourced directly from LIVE_SITE_AUDIT.md and ROUTE_INVENTORY.md.
 */
export const LEGACY_ROUTE_MAP: Record<string, string> = {
  "/products/SAP-Cloud-Servers-c192291847": ROUTES.PRODUCT_CLOUD_SERVERS,
  "/products/SAP-On-Premises-Servers-c193092211": ROUTES.PRODUCT_ON_PREM_SERVERS,
  "/products/account": ROUTES.ACCOUNT,
  "/products/account/favorites": ROUTES.ACCOUNT_FAVORITES,
  "/products/cart": ROUTES.CART,
  "/products/search": ROUTES.SEARCH,
}
