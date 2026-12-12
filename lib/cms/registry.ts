import type { PageDefinition } from "./define"
import { homePage } from "./pages/home"
import { aboutPage, careersPage, caseStudiesPage, contactPage, industriesPage, policyPages, servicesPage } from "./pages/site-pages"

/** Every CMS-managed page, in the order shown in Page Content. */
export const PAGE_DEFINITIONS: readonly PageDefinition[] = [
  homePage,
  aboutPage,
  servicesPage,
  industriesPage,
  caseStudiesPage,
  careersPage,
  contactPage,
  ...policyPages,
]

const BY_KEY = new Map(PAGE_DEFINITIONS.map((page) => [page.key, page]))

export function getPageDefinition(key: string): PageDefinition | undefined {
  return BY_KEY.get(key)
}

/**
 * Public routes whose SEO is managed centrally, including routes whose body
 * is not CMS-managed (solutions, reviews, products).
 */
export const SEO_PAGES: { key: string; title: string; route: string; important: boolean }[] = [
  { key: "home", title: "Home", route: "/", important: true },
  { key: "about", title: "About", route: "/about", important: true },
  { key: "services", title: "Services", route: "/services", important: true },
  { key: "solutions", title: "Solutions", route: "/solutions", important: true },
  { key: "products", title: "Products", route: "/products", important: true },
  { key: "reviews", title: "Client Stories & Reviews", route: "/reviews", important: false },
  { key: "contact", title: "Contact", route: "/contact", important: true },
  { key: "industries", title: "Industries", route: "/industries", important: false },
  { key: "case-studies", title: "Case Studies", route: "/case-studies", important: false },
  { key: "downloads", title: "Software & Downloads", route: "/downloads", important: false },
  { key: "careers", title: "Careers", route: "/careers", important: false },
  ...policyPages.map((page) => ({ key: page.key, title: page.title, route: page.route, important: false })),
]

export function getSeoPage(key: string) {
  return SEO_PAGES.find((page) => page.key === key)
}
