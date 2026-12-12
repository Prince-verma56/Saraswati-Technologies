import {
  ALL_CATALOGUE_PRODUCTS,
  CatalogueProduct,
  ProductCategory,
  ProductDeployment,
} from "./products-data"

export interface CatalogueFilterOptions {
  /**
   * The catalogue to search.
   *
   * Defaults to the verified built-in dataset so existing callers and tests
   * keep working, but every public surface now passes what the database
   * published — otherwise an administrator's new product could be saved
   * perfectly and still never appear in a list.
   */
  products?: CatalogueProduct[]
  query?: string
  category?: ProductCategory | "All"
  /** Multi-select families (sidebar checkboxes). Takes precedence over `category`. */
  categories?: ProductCategory[]
  deployment?: ProductDeployment | "All"
  deployments?: ProductDeployment[]
  /** Only systems flagged `featured` in the catalogue data. */
  featuredOnly?: boolean
  sort?: "name-asc" | "name-desc" | "featured"
  page?: number
  pageSize?: number
}

export interface CatalogueQueryResult {
  products: CatalogueProduct[]
  totalMatches: number
  totalPages: number
  currentPage: number
  pageSize: number
  counts: {
    total: number
    categories: Record<string, number>
    deployments: Record<string, number>
    /** Matches flagged featured under all other active refinements. */
    featured: number
  }
}

export const CATALOGUE_CATEGORIES: (ProductCategory | "All")[] = [
  "All",
  "ERP Solutions",
  "Database & Platform",
  "Analytics & BI",
  "Industry Solutions",
  "Add-Ons & Tools",
]

export const CATALOGUE_DEPLOYMENTS: ProductDeployment[] = [
  "Cloud",
  "On-Premises",
  "Hybrid",
]

/**
 * Filter and search the local product catalogue.
 * Supports keyword search across title and descriptions, category segmentation,
 * multi-deployment checkboxes, sorting, and pagination.
 */
export function queryProducts(options: CatalogueFilterOptions = {}): CatalogueQueryResult {
  const {
    products: source = ALL_CATALOGUE_PRODUCTS,
    query = "",
    category = "All",
    categories = [],
    deployment = "All",
    deployments = [],
    featuredOnly = false,
    sort = "featured",
    page = 1,
    pageSize = 12,
  } = options

  // Start from the supplied catalogue and apply search before computing facets.
  let searchMatches = [...source]

  // 1. Text search
  if (query.trim()) {
    const q = query.toLowerCase().trim()
    searchMatches = searchMatches.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.deployment.toLowerCase().includes(q)
    )
  }

  const matchesCategoryFor = (product: CatalogueProduct) =>
    categories.length > 0
      ? categories.includes(product.category)
      : !category || category === "All" || product.category === category

  const matchesDeployment = (product: CatalogueProduct) =>
    deployments.length > 0
      ? deployments.includes(product.deployment)
      : deployment === "All" || product.deployment === deployment

  // Featured count: every other refinement applied, featured flag excluded.
  const featuredCount = searchMatches.filter(
    (product) => product.featured && matchesDeployment(product) && matchesCategoryFor(product)
  ).length
  if (featuredOnly) searchMatches = searchMatches.filter((product) => product.featured)

  // Facet counts apply all other active refinements and exclude their own facet.
  const categoryBase = searchMatches.filter(
    (product) => deployments.length === 0
      ? deployment === "All" || product.deployment === deployment
      : deployments.includes(product.deployment)
  )
  const matchesCategory = matchesCategoryFor
  const deploymentBase = searchMatches.filter(matchesCategory)

  const categoriesCount: Record<string, number> = {}
  CATALOGUE_CATEGORIES.forEach((value) => {
    categoriesCount[value] = value === "All"
      ? categoryBase.length
      : categoryBase.filter((product) => product.category === value).length
  })

  const deploymentsCount: Record<string, number> = {}
  CATALOGUE_DEPLOYMENTS.forEach((value) => {
    deploymentsCount[value] = deploymentBase.filter((product) => product.deployment === value).length
  })

  let filtered = searchMatches.filter(matchesCategory)
  if (deployments.length > 0) {
    filtered = filtered.filter((product) => deployments.includes(product.deployment))
  } else if (deployment && deployment !== "All") {
    filtered = filtered.filter((product) => product.deployment === deployment)
  }

  // 4. Sorting
  if (sort === "name-asc") {
    filtered.sort((a, b) => a.title.localeCompare(b.title))
  } else if (sort === "name-desc") {
    filtered.sort((a, b) => b.title.localeCompare(a.title))
  } else if (sort === "featured") {
    filtered.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
  }

  // Compute total counts
  const totalMatches = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)

  // Sliced page products
  const startIndex = (currentPage - 1) * pageSize
  const paginatedProducts = filtered.slice(startIndex, startIndex + pageSize)

  return {
    products: paginatedProducts,
    totalMatches,
    totalPages,
    currentPage,
    pageSize,
    counts: {
      total: source.length,
      categories: categoriesCount,
      deployments: deploymentsCount,
      featured: featuredCount,
    },
  }
}

/**
 * Get product by slug.
 */
export function getProductBySlug(slug: string, products: CatalogueProduct[] = ALL_CATALOGUE_PRODUCTS): CatalogueProduct | undefined {
  return products.find((p) => p.slug === slug)
}

/**
 * Get related products based on category or deployment.
 */
export function getRelatedProducts(
  product: CatalogueProduct,
  limit: number = 4,
  products: CatalogueProduct[] = ALL_CATALOGUE_PRODUCTS
): CatalogueProduct[] {
  return products
    .filter(
      (p) =>
        p.slug !== product.slug &&
        (p.category === product.category || p.deployment === product.deployment)
    )
    .slice(0, limit)
}
