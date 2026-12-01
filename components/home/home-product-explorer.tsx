"use client"

import * as React from "react"
import { AnimatePresence, LayoutGroup, motion } from "motion/react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ProductImage } from "@/components/media/product-image"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import {
  Search,
  RotateCcw,
  ArrowRight,
  ShoppingCart,
  ArrowUpRight,
  LayoutGrid,
  Database,
  BarChart2,
  Briefcase,
  Wrench,
  Layers,
} from "lucide-react"
import {
  ALL_CATALOGUE_PRODUCTS,
} from "@/data/catalogue/products-data"
import { queryProducts } from "@/data/catalogue/products-repository"
import type { ProductCategory, ProductDeployment } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

const CATEGORIES = [
  { label: "All Products", value: "All", Icon: Layers },
  { label: "ERP Solutions", value: "ERP Solutions", Icon: LayoutGrid },
  { label: "Database & Platform", value: "Database & Platform", Icon: Database },
  { label: "Analytics & BI", value: "Analytics & BI", Icon: BarChart2 },
  { label: "Industry Solutions", value: "Industry Solutions", Icon: Briefcase },
  { label: "Add-Ons & Tools", value: "Add-Ons & Tools", Icon: Wrench },
] satisfies { label: string; value: ProductCategory | "All"; Icon: typeof Layers }[]

export function HomeProductExplorer() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<ProductCategory | "All">("All")
  const [selectedDeployments, setSelectedDeployments] = React.useState<ProductDeployment[]>([])
  const [sortOrder, setSortOrder] = React.useState<"name-asc" | "name-desc" | "featured">("featured")
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)

  // Share the catalogue's canonical filtering and facet counts.
  const queryResult = React.useMemo(() => queryProducts({
    query: searchQuery,
    category: selectedCategory,
    deployments: selectedDeployments,
    sort: sortOrder,
    page: 1,
    pageSize: 8,
  }), [searchQuery, selectedCategory, selectedDeployments, sortOrder])

  const displayedProducts = queryResult.products

  const handleToggleDeployment = (deployment: ProductDeployment) => {
    setSelectedDeployments((current) =>
      current.includes(deployment)
        ? current.filter((value) => value !== deployment)
        : [...current, deployment]
    )
  }

  const handleResetFilters = () => {
    setSearchQuery("")
    setSelectedCategory("All")
    setSelectedDeployments([])
    setSortOrder("featured")
  }

  const handleQuickAdd = (
    e: React.MouseEvent<HTMLButtonElement>,
    product: (typeof ALL_CATALOGUE_PRODUCTS)[number]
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
      const cardEl = e.currentTarget.closest(
        `[data-product-card="${product.id}"]`
      )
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

  const isFilterActive =
    searchQuery.trim().length > 0 ||
    selectedCategory !== "All" ||
    selectedDeployments.length > 0

  return (
    <section className="w-full py-12 sm:py-16 md:py-20 bg-surface-soft/40" id="products">
      <Container>
        {/* Editorial heading and responsive catalogue search */}
        <div className="mb-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.65fr)] xl:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Our Products
              </span>
            </div>
            <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink tracking-tight">
              Explore Our SAP Products
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
              A wide range of verified SAP enterprise platforms, modules, and managed server environments.
            </p>
          </div>

          <div className="w-full xl:max-w-xl xl:justify-self-end">
            <div className="relative w-full">
              <label htmlFor="home-product-search" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Search catalogue
              </label>
              <Input
                id="home-product-search"
                type="text"
                placeholder="Search SAP products, modules or licenses..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-11 rounded-full border-border bg-white pl-4 pr-11 text-xs shadow-2xs placeholder:text-muted-foreground focus-visible:ring-primary"
              />
              <Search className="pointer-events-none absolute right-4 top-[2.2rem] size-4 text-primary" aria-hidden="true" />
            </div>
          </div>
        </div>

        <nav
          aria-label="Filter products by category"
          className="no-scrollbar mb-7 flex items-center gap-2 overflow-x-auto pb-2 lg:flex-wrap lg:overflow-visible"
        >
          {CATEGORIES.map(({ label, value, Icon }) => {
            const isSelected = selectedCategory === value
            const count = value === "All"
              ? queryResult.counts.categories.All
              : queryResult.counts.categories[value]

            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedCategory(value)}
                aria-pressed={isSelected}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold outline-none transition-[background-color,border-color,color,box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-primary sm:px-4",
                  isSelected
                    ? "border-primary bg-primary text-white shadow-xs"
                    : "border-border/80 bg-white text-ink hover:border-primary/40 hover:bg-surface-soft hover:text-primary"
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                <span className={cn(
                  "rounded-full px-1.5 text-[10px] font-mono leading-5 tabular-nums",
                  isSelected ? "bg-white/20 text-white" : "bg-surface-soft text-muted-foreground"
                )}>
                  {count}
                </span>
              </button>
            )
          })}
        </nav>

        {/* Deployment filters complement the category tabs above. */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <aside className="hidden space-y-5 rounded-2xl border border-border/80 bg-white p-5 shadow-xs lg:sticky lg:top-24 lg:col-span-3 lg:block">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h3 className="text-sm font-bold text-ink">Refine Results</h3>
              {isFilterActive && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-deep-blue focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <RotateCcw className="size-3" aria-hidden="true" /> Reset All
                </button>
              )}
            </div>
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink">Deployment</h4>
              {(["Cloud", "On-Premises"] as const).map((deployment) => (
                <div key={deployment} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`home-dep-${deployment}`}
                      checked={selectedDeployments.includes(deployment)}
                      onCheckedChange={() => handleToggleDeployment(deployment)}
                    />
                    <label htmlFor={`home-dep-${deployment}`} className="cursor-pointer select-none text-xs text-body transition-colors hover:text-ink">
                      {deployment === "Cloud" ? "Cloud (SaaS)" : deployment}
                    </label>
                  </div>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    ({queryResult.counts.deployments[deployment] || 0})
                  </span>
                </div>
              ))}
            </div>
          </aside>

          {/* Product grid and concise result controls */}
          <div className="space-y-4 lg:col-span-9">
            {/* Status Bar */}
            <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-white border border-border/80 shadow-2xs">
              <div className="flex items-center gap-2">
                <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
                  <SheetTrigger
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-surface-soft hover:text-deep-blue lg:hidden"
                    render={<Button variant="outline" size="sm" />}
                  >
                    Refine
                    {selectedDeployments.length > 0 && (
                      <Badge className="flex size-4 items-center justify-center bg-primary p-0 text-[10px] text-white">
                        {selectedDeployments.length}
                      </Badge>
                    )}
                  </SheetTrigger>
                  <SheetContent side="right" data-lenis-prevent className="w-[min(88vw,360px)] space-y-6 overflow-y-auto p-6">
                    <SheetHeader>
                      <SheetTitle className="text-base text-ink">Refine SAP Products</SheetTitle>
                      <SheetDescription className="text-xs text-muted-foreground">
                        Filter by deployment model. Product categories are available above the results.
                      </SheetDescription>
                    </SheetHeader>
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-ink">Deployment</h4>
                      {(["Cloud", "On-Premises"] as const).map((deployment) => (
                        <div key={deployment} className="flex items-center justify-between gap-3 text-xs text-body">
                          <span className="flex items-center gap-2">
                            <Checkbox
                              id={`mobile-dep-${deployment}`}
                              checked={selectedDeployments.includes(deployment)}
                              onCheckedChange={() => handleToggleDeployment(deployment)}
                            />
                            <label htmlFor={`mobile-dep-${deployment}`} className="cursor-pointer select-none transition-colors hover:text-ink">
                              {deployment === "Cloud" ? "Cloud (SaaS)" : deployment}
                            </label>
                          </span>
                          <span className="tabular-nums text-muted-foreground">({queryResult.counts.deployments[deployment] || 0})</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 border-t border-border pt-4">
                      <Button size="sm" className="w-full" onClick={() => setMobileFilterOpen(false)}>
                        Show {queryResult.totalMatches} Products
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleResetFilters}>
                        Reset
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>
                <span className="text-xs text-muted-foreground">
                  Showing <strong className="text-ink font-semibold">{displayedProducts.length}</strong> of{" "}
                  {queryResult.totalMatches} Products
                </span>
              </div>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-muted-foreground">Sort:</span>
                <Select
                  value={sortOrder}
                  onValueChange={(val) => setSortOrder(val as "name-asc" | "name-desc" | "featured")}
                >
                  <SelectTrigger className="h-8 text-xs w-36 rounded-lg bg-surface">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent align="end" sideOffset={4}>
                    <SelectItem value="featured">Popularity</SelectItem>
                    <SelectItem value="name-asc">Name (A–Z)</SelectItem>
                    <SelectItem value="name-desc">Name (Z–A)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Product Card Grid */}
            {displayedProducts.length > 0 ? (
              <>
                <LayoutGroup id="home-catalogue-products">
                <div
                  className="flex sm:grid sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory gap-3.5 sm:gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 no-scrollbar"
                >
                  <AnimatePresence initial={false} mode="popLayout">
                  {displayedProducts.map((product) => (
                    <motion.div
                      key={product.slug}
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? false : { opacity: 1, y: 7, scale: 1 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0.72, y: -4, scale: 1 }}
                      transition={{
                        layout: { duration: prefersReducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] },
                        opacity: { duration: prefersReducedMotion ? 0 : 0.2 },
                        y: { duration: prefersReducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] },
                        scale: { duration: prefersReducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] },
                      }}
                      data-product-card={product.id}
                      className="group relative flex flex-col justify-between p-4 rounded-2xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-[border-color,box-shadow] outline-none w-[76vw] max-w-[280px] sm:w-auto shrink-0 snap-start"
                    >
                      <div>
                        {/* Top: SAP Badge + Deployment */}
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-extrabold tracking-tight">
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

                        {/* Title & Description */}
                        <Link href={`/products/${product.slug}`}>
                          <h3 className="text-sm font-bold text-ink group-hover:text-deep-blue transition-colors tracking-tight line-clamp-1">
                            {product.title}
                          </h3>
                        </Link>
                        <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2 mt-1">
                          {product.shortDescription}
                        </p>
                      </div>

                      {/* Bottom: Action */}
                      <div className="pt-3 mt-3 border-t border-border/60 flex items-center justify-between text-xs font-semibold text-primary">
                        <Link
                          href={`/products/${product.slug}`}
                          className="text-[11px] font-medium text-muted-foreground hover:text-deep-blue transition-colors inline-flex items-center gap-1"
                        >
                          <span>View Details</span>
                          <ArrowRight className="size-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(e, product)}
                          className="size-7 rounded-full bg-primary/10 hover:bg-primary text-primary hover:text-white flex items-center justify-center transition-colors shadow-2xs"
                          aria-label={`Add ${product.title} to bag`}
                          title="Add to Bag"
                        >
                          <ShoppingCart className="size-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                  </AnimatePresence>
                </div>
                </LayoutGroup>

                {/* View Full Catalogue */}
                <div className="pt-4 flex justify-center">
                  <Button
                    size="lg"
                    variant="outline"
                    className="gap-2 rounded-full px-6 border-border/80 bg-white hover:bg-surface-soft text-ink hover:text-deep-blue text-xs font-semibold shadow-xs"
                    render={<Link href="/products" />}
                  >
                    <span>View All {ALL_CATALOGUE_PRODUCTS.length} Systems in Full Catalogue</span>
                    <ArrowUpRight className="size-3.5" />
                  </Button>
                </div>
              </>
            ) : (
              /* Empty State */
              <div className="p-12 text-center rounded-2xl bg-white border border-border/80 shadow-xs space-y-4">
                <div className="size-12 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-muted-foreground">
                  <Search className="size-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-ink">No matching SAP products found</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  Try adjusting your search query, clearing filters, or browsing all product families.
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={handleResetFilters} className="gap-1.5">
                  <RotateCcw className="size-3.5" />
                  <span>Reset All Filters</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  )
}
