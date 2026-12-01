"use client"

import * as React from "react"
import { AnimatePresence, LayoutGroup, motion } from "motion/react"
import Link from "next/link"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { Container } from "@/components/layout/container"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { ProductImage } from "@/components/media/product-image"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  Search,
  Filter,
  ChevronDown,
  RotateCcw,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Server,
} from "lucide-react"
import {
  queryProducts,
  CATALOGUE_CATEGORIES,
  CATALOGUE_DEPLOYMENTS,
} from "@/data/catalogue/products-repository"
import {
  CatalogueProduct,
  ProductCategory,
  ProductDeployment,
} from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

interface CatalogueExplorerProps {
  initialCategory?: ProductCategory | "All"
  initialDeployment?: ProductDeployment | "All"
  title?: string
  subtitle?: string
}

export function CatalogueExplorer({
  initialCategory,
  initialDeployment,
  title = "Find the Right SAP Solution for Your Business",
  subtitle = "Explore SAP platforms, infrastructure solutions, enterprise applications and specialized business modules.",
}: CatalogueExplorerProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  // Read URL search params
  const urlQuery = searchParams.get("q") || ""
  const selectedCategory = (searchParams.get("category") as ProductCategory | "All") || initialCategory || "All"
  const urlDeployment = (searchParams.get("deployment") as ProductDeployment | "All") || initialDeployment || "All"
  const urlDeploymentsParam = searchParams.get("deployments")
  const selectedDeployments: ProductDeployment[] = React.useMemo(() => {
    if (urlDeploymentsParam) {
      return urlDeploymentsParam.split(",") as ProductDeployment[]
    }
    if (urlDeployment !== "All") {
      return [urlDeployment]
    }
    return []
  }, [urlDeploymentsParam, urlDeployment])
  const sortOrder = (searchParams.get("sort") as "name-asc" | "name-desc" | "featured") || "featured"
  const currentPage = parseInt(searchParams.get("page") || "1", 10)

  // Local state for instant text input typing
  const [searchQuery, setSearchQuery] = React.useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = React.useState(urlQuery)
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)

  // Sync text input when urlQuery changes externally (e.g. browser back/forward or reset)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setSearchQuery(urlQuery)
  }

  // Push updated filter state to URL
  const updateUrl = React.useCallback(
    (updates: {
      q?: string
      category?: ProductCategory | "All"
      deployments?: ProductDeployment[]
      sort?: "name-asc" | "name-desc" | "featured"
      page?: number
    }) => {
      const params = new URLSearchParams()

      const newQ = updates.q !== undefined ? updates.q : searchQuery
      const newCat = updates.category !== undefined ? updates.category : selectedCategory
      const newDeps = updates.deployments !== undefined ? updates.deployments : selectedDeployments
      const newSort = updates.sort !== undefined ? updates.sort : sortOrder
      const newPage = updates.page !== undefined ? updates.page : 1

      if (newQ.trim()) params.set("q", newQ.trim())
      if (newCat && newCat !== "All") params.set("category", newCat)
      if (newDeps.length > 0) params.set("deployments", newDeps.join(","))
      if (newSort && newSort !== "featured") params.set("sort", newSort)
      if (newPage > 1) params.set("page", newPage.toString())

      const qs = params.toString()
      const newUrl = qs ? `${pathname}?${qs}` : pathname
      router.push(newUrl, { scroll: false })
    },
    [searchQuery, selectedCategory, selectedDeployments, sortOrder, pathname, router]
  )

  // Query products repository
  const queryResult = React.useMemo(() => {
    return queryProducts({
      query: searchQuery,
      category: selectedCategory,
      deployments: selectedDeployments,
      sort: sortOrder,
      page: currentPage,
      pageSize: 12,
    })
  }, [searchQuery, selectedCategory, selectedDeployments, sortOrder, currentPage])

  // Handlers
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setSearchQuery(val)
    updateUrl({ q: val, page: 1 })
  }

  const handleCategorySelect = (cat: ProductCategory | "All") => {
    updateUrl({ category: cat, page: 1 })
  }

  const handleToggleDeployment = (dep: ProductDeployment) => {
    const updated = selectedDeployments.includes(dep)
      ? selectedDeployments.filter((d) => d !== dep)
      : [...selectedDeployments, dep]
    updateUrl({ deployments: updated, page: 1 })
  }

  const handleSortChange = (val: "name-asc" | "name-desc" | "featured") => {
    updateUrl({ sort: val })
  }

  const handlePageChange = (newPage: number) => {
    updateUrl({ page: newPage })
  }

  const focusSearch = () => {
    requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }))
  }

  const handleQuickAdd = (
    e: React.MouseEvent<HTMLButtonElement>,
    product: CatalogueProduct
  ) => {
    e.preventDefault()
    e.stopPropagation()

    const resolvedImage =
      getProductImage(product.slug) || product.image || product.visualUrl
    const targetLineId = generateLineId(product.id, 3, product.deployment)

    addToCart({
      id: targetLineId,
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      deploymentLabel: product.deployment,
      durationMonths: 3,
      quantity: 1,
      currency: "INR",
      deliveryEstimate: "24-48 Business Hours",
      image: resolvedImage || undefined,
      category: product.category,
      pricingModel: "quote",
    })

    openCartDrawer()

    if (!prefersReducedMotion && typeof document !== "undefined") {
      const cardEl = e.currentTarget.closest(`[data-product-card="${product.id}"]`)
      const sourceEl =
        (cardEl?.querySelector(
          `[data-product-image="${product.id}"]`
        ) as HTMLElement | null) || (cardEl as HTMLElement | null)

      if (sourceEl) {
        flyToCartDrawer({
          sourceElement: sourceEl,
          targetLineId,
          imageSrc: resolvedImage || undefined,
          onBeforeFlight: () => {
            setLastAddedLineId(targetLineId)
          },
          onLand: () => {
            setLastAddedLineId(null)
            showCartToast({
              title: product.title,
              durationMonths: 3,
              quantity: 1,
            })
          },
        })
      } else {
        setLastAddedLineId(null)
        showCartToast({
          title: product.title,
          durationMonths: 3,
          quantity: 1,
        })
      }
    } else {
      setLastAddedLineId(null)
      showCartToast({
        title: product.title,
        durationMonths: 3,
        quantity: 1,
      })
    }
  }

  const handleResetFilters = () => {
    setSearchQuery("")
    router.push(pathname, { scroll: false })
  }

  const isFilterActive =
    searchQuery.trim().length > 0 ||
    selectedCategory !== "All" ||
    selectedDeployments.length > 0 ||
    sortOrder !== "featured"

  return (
    <div className="w-full pb-20">
      {/* 1. Header / Page Hero Introduction */}
      <section className="border-b border-border/70 bg-surface-soft/35 py-10 sm:py-14 lg:py-16">
        <Container>
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
            <div className="lg:col-span-7">
              <div className="mb-5 flex items-center gap-3">
                <span className="size-2 rounded-sm bg-primary" aria-hidden="true" />
                <span className="text-xs font-bold tracking-widest text-primary uppercase">
                  SAP Product Catalogue
                </span>
              </div>

              <h1 data-motion="textLineReveal" className="max-w-[18ch] text-[clamp(3.2rem,6.5vw,6.4rem)] font-semibold leading-[0.94] tracking-[-0.055em] text-ink">
                {title}
              </h1>
            </div>

            <div data-motion="softReveal" className="max-w-xl border-l-2 border-primary/25 pl-4 lg:col-span-5 lg:justify-self-end">
              <p className="text-sm leading-relaxed text-body sm:text-base">
                {subtitle}
              </p>
              <div className="relative">
                <Input
                  ref={searchInputRef}
                  aria-label="Search SAP product catalogue"
                  type="text"
                  placeholder="Search 50+ SAP systems by name, module acronym, or description..."
                  value={searchQuery}
                  onChange={handleSearchChange}
                  className="mt-5 h-12 rounded-xl border-border bg-white pl-4 pr-12 text-xs shadow-xs placeholder:text-muted-foreground focus-visible:ring-primary sm:text-sm"
                />
                <div className="pointer-events-none absolute right-1.5 top-[1.375rem] flex size-9 items-center justify-center rounded-lg bg-primary text-white">
                  <Search className="size-4" />
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Main Content Container */}
      <Container className="pt-8">
        {/* Horizontal Category Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 no-scrollbar">
          {CATALOGUE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat
            const count = queryResult.counts.categories[cat] || 0

            return (
              <button
                key={cat}
                onClick={() => handleCategorySelect(cat)}
                className={cn(
                  "px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all outline-none",
                  "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 select-none",
                  isSelected
                    ? "bg-primary text-white shadow-xs font-semibold"
                    : "bg-white border border-border text-body hover:border-primary/40 hover:text-ink shadow-2xs"
                )}
              >
                <span>{cat}</span>
                <span
                  className={cn(
                    "ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full font-mono",
                    isSelected ? "bg-white/20 text-white" : "bg-surface-soft text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Layout: Sidebar Filters + Products Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Filter Sidebar */}
          <aside className="sticky top-24 hidden space-y-5 rounded-2xl border border-border bg-white p-5 shadow-xs lg:col-span-3 lg:block">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 text-xs font-bold text-ink uppercase tracking-wider">
                <Filter className="size-3.5 text-primary" />
                <span>Refine Results</span>
              </div>
              {isFilterActive && (
                <button
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  <RotateCcw className="size-2.5" />
                  <span>Reset All</span>
                </button>
              )}
            </div>

            <details open className="group/filter">
              <summary className="cursor-pointer list-none border-b border-border/60 pb-3 text-xs font-bold text-ink focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-2">
                  <span>Deployment Architecture</span>
                  <ChevronDown className="size-3.5 text-primary transition-transform duration-200 group-open/filter:rotate-180" aria-hidden="true" />
                </span>
              </summary>
              <div className="space-y-3 pt-3">
                {CATALOGUE_DEPLOYMENTS.map((dep) => (
                  <div key={dep} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`cat-dep-${dep}`}
                        checked={selectedDeployments.includes(dep)}
                        onCheckedChange={() => handleToggleDeployment(dep)}
                      />
                      <label
                        htmlFor={`cat-dep-${dep}`}
                        className="cursor-pointer select-none text-xs text-body"
                      >
                        {dep === "Cloud"
                          ? "SAP Cloud Server"
                          : dep === "On-Premises"
                            ? "SAP On-Premises Server"
                            : "Hybrid Deployment"}
                      </label>
                    </div>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      ({queryResult.counts.deployments[dep] || 0})
                    </span>
                  </div>
                ))}
              </div>
            </details>

            {/* Service & Pricing Assurance Notice */}
            <div className="p-3.5 rounded-xl bg-surface-soft border border-border text-[11px] text-muted-foreground space-y-1.5">
              <div className="flex items-center gap-1.5 text-ink font-semibold">
                <ShieldCheck className="size-3.5 text-primary" />
                <span>Verified Basis Support</span>
              </div>
              <p className="leading-snug">
                Charges cover 24x7 Basis administration and remote server availability. Systems operate under SAP NCL licensing guidelines.
              </p>
            </div>
          </aside>

          {/* Right Product Grid Area */}
          <div className="lg:col-span-9 space-y-5">
            {/* Top Toolbar: Count, Mobile Filters, and Sorting */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-xl bg-white border border-border shadow-2xs">
              <div className="flex min-w-0 items-center gap-2">
                {/* Mobile Filter Sheet Trigger */}
                <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
                  <SheetTrigger
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-ink hover:bg-surface-soft"
                    render={<Button variant="outline" size="sm" />}
                  >
                    <Filter className="size-3.5 text-primary" />
                    <span>Filters</span>
                    {selectedDeployments.length > 0 && (
                      <Badge className="size-4 p-0 text-[10px] flex items-center justify-center bg-primary text-white">
                        {selectedDeployments.length}
                      </Badge>
                    )}
                  </SheetTrigger>

                  <SheetContent side="right" data-lenis-prevent className="w-[300px] space-y-6 overflow-y-auto p-6">
                    <SheetHeader>
                      <SheetTitle className="text-base text-ink">Catalogue Filters</SheetTitle>
                      <SheetDescription className="text-xs text-muted-foreground">
                        Filter by the deployment types available in the catalogue.
                      </SheetDescription>
                    </SheetHeader>

                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
                        Deployment
                      </h4>
                      {CATALOGUE_DEPLOYMENTS.map((dep) => (
                        <div key={dep} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`sheet-dep-${dep}`}
                              checked={selectedDeployments.includes(dep)}
                              onCheckedChange={() => handleToggleDeployment(dep)}
                            />
                            <label htmlFor={`sheet-dep-${dep}`} className="text-xs text-body">
                              {dep}
                            </label>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            ({queryResult.counts.deployments[dep] || 0})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-border pt-4 flex gap-2">
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => setMobileFilterOpen(false)}
                      >
                        Apply Filters ({queryResult.totalMatches})
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleResetFilters}
                      >
                        Reset
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>

                <span className="truncate text-xs text-muted-foreground">
                  Showing{" "}
                  <AnimatePresence initial={false} mode="wait">
                    <motion.strong
                      key={`${queryResult.currentPage}-${queryResult.totalMatches}`}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                      className="inline-block font-semibold text-ink"
                    >
                      {queryResult.products.length > 0
                        ? (queryResult.currentPage - 1) * queryResult.pageSize + 1
                        : 0}
                      –
                      {Math.min(
                        queryResult.currentPage * queryResult.pageSize,
                        queryResult.totalMatches
                      )} of {queryResult.totalMatches} verified SAP environments
                    </motion.strong>
                  </AnimatePresence>
                </span>
              </div>

              {/* Sorting Control */}
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-muted-foreground">Sort by:</span>
                <Select
                  value={sortOrder}
                  onValueChange={(val) =>
                    handleSortChange(val as "name-asc" | "name-desc" | "featured")
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-40 rounded-lg bg-surface">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="featured">Featured Systems</SelectItem>
                    <SelectItem value="name-asc">Name (A–Z)</SelectItem>
                    <SelectItem value="name-desc">Name (Z–A)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Active Filter Chips */}
            <AnimatePresence initial={false}>
              {isFilterActive && (
                <motion.div
                  key="active-filter-chips"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                  className="flex flex-wrap items-center gap-2"
                >
                <span className="text-xs text-muted-foreground">Active filters:</span>
                <LayoutGroup id="catalogue-active-filters">
                  <AnimatePresence initial={false}>
                {searchQuery && (
                  <motion.span
                    layout={!prefersReducedMotion}
                    key="filter-search"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.97 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                    className="inline-flex"
                  >
                    <Badge variant="secondary" className="gap-1 text-xs">
                      Search: &ldquo;{searchQuery}&rdquo;
                      <button
                        type="button"
                        aria-label="Remove search filter"
                        onClick={() => {
                        setSearchQuery("")
                        updateUrl({ q: "" })
                          focusSearch()
                        }}
                        className="ml-1 rounded-sm hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        ×
                      </button>
                    </Badge>
                  </motion.span>
                )}
                {selectedCategory !== "All" && (
                  <motion.span
                    layout={!prefersReducedMotion}
                    key="filter-category"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.97 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                    className="inline-flex"
                  >
                    <Badge variant="secondary" className="gap-1 text-xs">
                      Category: {selectedCategory}
                      <button
                        type="button"
                        aria-label={`Remove ${selectedCategory} category filter`}
                        onClick={() => {
                          handleCategorySelect("All")
                          focusSearch()
                        }}
                        className="ml-1 rounded-sm hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        ×
                      </button>
                    </Badge>
                  </motion.span>
                )}
                {selectedDeployments.map((d) => (
                  <motion.span
                    layout={!prefersReducedMotion}
                    key={`filter-deployment-${d}`}
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.97 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                    className="inline-flex"
                  >
                    <Badge variant="secondary" className="gap-1 text-xs">
                      {d}
                      <button
                        type="button"
                        aria-label={`Remove ${d} deployment filter`}
                        onClick={() => {
                          handleToggleDeployment(d)
                          focusSearch()
                        }}
                        className="ml-1 rounded-sm hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        ×
                      </button>
                    </Badge>
                  </motion.span>
                ))}
                  </AnimatePresence>
                </LayoutGroup>
                <button
                  type="button"
                  onClick={() => {
                    handleResetFilters()
                    focusSearch()
                  }}
                  className="ml-2 text-xs font-semibold text-primary hover:underline"
                >
                  Clear all
                </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Product cards animate presence and position without fading the whole grid. */}
            <LayoutGroup id="catalogue-products">
              <div
                id="catalogue-results"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  {queryResult.products.length > 0 ? queryResult.products.map((product) => (
                    <motion.article
                      key={product.slug}
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? false : { opacity: 1, y: 7, scale: 1 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0.72, y: -4, scale: 1 }}
                      transition={{
                        layout: { duration: prefersReducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] },
                        opacity: { duration: prefersReducedMotion ? 0 : 0.2 },
                        y: { duration: prefersReducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] },
                        scale: { duration: prefersReducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] },
                      }}
                      data-product-card={product.id}
                      className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-white p-4 shadow-2xs transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-card"
                    >
                    <div>
                      {/* Top Bar: SAP Badge + Deployment Type */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-primary/10 text-primary text-[11px] font-bold tracking-tight">
                          <span>SAP</span>
                        </div>
                        <span className="text-[10px] font-medium text-muted-foreground bg-surface-soft px-2 py-0.5 rounded-full">
                          {product.deployment}
                        </span>
                      </div>

                      {/* 3D Visual Asset */}
                      <div
                        data-product-image={product.id}
                        data-motion="mediaReveal"
                        className="relative w-full h-18 flex items-center justify-center mb-3"
                      >
                        <ProductImage
                          slug={product.slug}
                          src={product.image || product.visualUrl}
                          title={product.title}
                          category={product.category}
                        />
                      </div>

                      {/* Product Title & Short Description */}
                      <Link href={`/products/${product.slug}`}>
                        <h3 className="text-sm font-bold text-ink group-hover:text-deep-blue transition-colors tracking-tight line-clamp-1">
                          {product.title}
                        </h3>
                      </Link>
                      <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2 mt-1">
                        {product.shortDescription}
                      </p>

                      {/* Pricing Policy Status */}
                      <div className="mt-3 pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                        <span className="font-semibold text-ink">Price:</span> Quote upon configuration
                      </div>
                    </div>

                    {/* Bottom Action Triggers */}
                    <div className="pt-3 mt-3 border-t border-border/60 flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs h-8 border-border hover:border-primary/40 hover:text-deep-blue"
                        render={<Link href={`/products/${product.slug}`} />}
                      >
                        View System
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleQuickAdd(e, product)}
                        className="h-8 px-2.5 text-xs font-semibold gap-1.5 shrink-0 bg-primary/5 text-primary border-primary/20 hover:bg-primary hover:text-white transition-colors"
                        aria-label={`Add ${product.title} to bag`}
                        title="Add to Bag"
                      >
                        <ShoppingCart className="size-3.5" />
                        <span className="hidden xl:inline">Add</span>
                      </Button>
                    </div>
                    </motion.article>
                  )) : (
                    <motion.div
                      key="catalogue-empty-state"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                      className="col-span-full space-y-4 rounded-2xl border border-border bg-white p-14 text-center shadow-xs"
                    >
                      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-surface-soft text-primary">
                        <Server className="size-6" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-ink">No matching SAP environments</h3>
                        <p className="mx-auto max-w-sm text-xs text-muted-foreground">
                          No products matched your active filters. Try clearing your search keyword or switching category tabs.
                        </p>
                      </div>
                      <Button size="sm" onClick={handleResetFilters} className="gap-1.5">
                        <RotateCcw className="size-3.5" />
                        <span>Reset All Filters</span>
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </LayoutGroup>

            {/* Pagination Controls */}
            {queryResult.totalPages > 1 && (
              <div className="flex items-center justify-between pt-6 border-t border-border">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={queryResult.currentPage <= 1}
                  onClick={() => handlePageChange(queryResult.currentPage - 1)}
                  className="gap-1.5 text-xs"
                >
                  <ChevronLeft className="size-3.5" />
                  <span>Previous</span>
                </Button>

                <div className="flex items-center gap-1.5">
                  {Array.from({ length: queryResult.totalPages }, (_, i) => i + 1).map((pg) => (
                    <button
                      key={pg}
                      onClick={() => handlePageChange(pg)}
                      className={cn(
                        "size-8 rounded-lg text-xs font-medium transition-colors",
                        pg === queryResult.currentPage
                          ? "bg-primary text-white font-semibold shadow-xs"
                          : "bg-white border border-border text-body hover:bg-surface-soft"
                      )}
                    >
                      {pg}
                    </button>
                  ))}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={queryResult.currentPage >= queryResult.totalPages}
                  onClick={() => handlePageChange(queryResult.currentPage + 1)}
                  className="gap-1.5 text-xs"
                >
                  <span>Next</span>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </Container>
    </div>
  )
}
