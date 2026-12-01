"use client"

import * as React from "react"
import Link from "next/link"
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
  ProductCategory,
  ProductDeployment,
} from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

// ── Category definitions with icons ─────────────────────────────────────────
const CATEGORIES: {
  label: string
  value: ProductCategory | "All"
  Icon: React.ElementType
}[] = [
  { label: "All Products", value: "All", Icon: Layers },
  { label: "ERP Solutions", value: "ERP Solutions", Icon: LayoutGrid },
  { label: "Database & Platform", value: "Database & Platform", Icon: Database },
  { label: "Analytics & BI", value: "Analytics & BI", Icon: BarChart2 },
  { label: "Industry Solutions", value: "Industry Solutions", Icon: Briefcase },
  { label: "Add-Ons & Tools", value: "Add-Ons & Tools", Icon: Wrench },
]

// ── Animation key so React re-mounts cards when filter changes ───────────────
function useFilterAnimKey(deps: unknown[]): number {
  const [key, setKey] = React.useState(0)
  const isFirst = React.useRef(true)
  React.useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return }
    setKey((k) => k + 1)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return key
}

export function HomeProductExplorer() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<ProductCategory | "All">("All")
  const [selectedDeployments, setSelectedDeployments] = React.useState<ProductDeployment[]>([])
  const [sortOrder, setSortOrder] = React.useState<"name-asc" | "name-desc" | "featured">("featured")
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)

  // Filter products dynamically from verified catalogue
  const filteredProducts = React.useMemo(() => {
    let result = ALL_CATALOGUE_PRODUCTS

    if (selectedCategory !== "All") {
      result = result.filter((p) => p.category === selectedCategory)
    }
    if (selectedDeployments.length > 0) {
      result = result.filter((p) => selectedDeployments.includes(p.deployment))
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
    }

    return [...result].sort((a, b) => {
      if (sortOrder === "name-asc") return a.title.localeCompare(b.title)
      if (sortOrder === "name-desc") return b.title.localeCompare(a.title)
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0)
    })
  }, [searchQuery, selectedCategory, selectedDeployments, sortOrder])

  const displayedProducts = filteredProducts.slice(0, 8)

  // Bump this key every time filters change → forces card DOM nodes to re-mount
  // so CSS animation runs fresh on each filter change
  const animKey = useFilterAnimKey([selectedCategory, selectedDeployments, searchQuery, sortOrder])

  const deploymentCounts = React.useMemo(() => ({
    Cloud: ALL_CATALOGUE_PRODUCTS.filter((p) => p.deployment === "Cloud").length,
    "On-Premises": ALL_CATALOGUE_PRODUCTS.filter((p) => p.deployment === "On-Premises").length,
    Hybrid: ALL_CATALOGUE_PRODUCTS.filter((p) => p.deployment === "Hybrid").length,
  }), [])

  const handleToggleDeployment = (dep: ProductDeployment) => {
    setSelectedDeployments((prev) =>
      prev.includes(dep) ? prev.filter((d) => d !== dep) : [...prev, dep]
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
        {/* Section Heading & Search Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="w-4 h-0.5 bg-primary/70 rounded-full" />
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Our Products
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink tracking-tight">
              Explore Our SAP Products
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
              A wide range of verified SAP enterprise platforms, modules, and managed server environments.
            </p>
          </div>

          {/* Search Control */}
          <div className="relative w-full lg:w-96">
            <Input
              type="text"
              placeholder="Search for SAP products, modules or licenses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 pl-4 pr-11 rounded-full border-border bg-white text-xs placeholder:text-muted-foreground shadow-2xs focus-visible:ring-primary"
            />
            <div className="absolute right-1.5 top-1.5 size-8 rounded-full bg-primary flex items-center justify-center text-white pointer-events-none">
              <Search className="size-3.5" />
            </div>
          </div>
        </div>

        {/* ── Horizontal Category Tabs with Icons ──────────────────────────── */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-8 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.value
            const count =
              cat.value === "All"
                ? ALL_CATALOGUE_PRODUCTS.length
                : ALL_CATALOGUE_PRODUCTS.filter((p) => p.category === cat.value).length
            const { Icon } = cat

            return (
              <button
                key={cat.label}
                onClick={() => setSelectedCategory(cat.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0",
                  isSelected
                    ? "bg-primary text-white shadow-xs"
                    : "bg-white text-ink border border-border/80 hover:border-primary/40 hover:bg-surface-soft hover:text-primary"
                )}
                aria-pressed={isSelected}
              >
                <Icon
                  className={cn(
                    "size-3.5 shrink-0 transition-colors",
                    isSelected ? "text-white" : "text-muted-foreground"
                  )}
                />
                <span>{cat.label}</span>
                <span
                  className={cn(
                    "text-[10px] font-mono px-1.5 rounded-full leading-5",
                    isSelected ? "bg-white/20 text-white" : "bg-surface-soft text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Filter Sidebar + Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ── Desktop Left Sidebar ─────────────────────────────────────── */}
          <div className="hidden lg:block lg:col-span-3 p-5 rounded-2xl bg-white border border-border/80 shadow-xs space-y-6 sticky top-24">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <div className="flex items-center gap-2">
                <Filter className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-ink">Refine Results</h3>
              </div>
              {isFilterActive && (
                <button
                  onClick={handleResetFilters}
                  className="text-xs text-primary font-medium hover:underline cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="size-3" />
                  <span>Reset All</span>
                </button>
              )}
            </div>

            {/* Deployment Filter */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider">Deployment</h4>
              {(["Cloud", "On-Premises", "Hybrid"] as ProductDeployment[]).map((dep) => (
                <div key={dep} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`home-dep-${dep}`}
                      checked={selectedDeployments.includes(dep)}
                      onCheckedChange={() => handleToggleDeployment(dep)}
                    />
                    <label
                      htmlFor={`home-dep-${dep}`}
                      className="text-xs text-body hover:text-ink cursor-pointer select-none"
                    >
                      {dep === "Cloud" ? "Cloud (SaaS)" : dep}
                    </label>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    ({deploymentCounts[dep]})
                  </span>
                </div>
              ))}
            </div>

            {/* Solution Family Quick Filter */}
            <div className="space-y-1 pt-4 border-t border-border/60">
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-3">Solution Family</h4>
              {CATEGORIES.filter((c) => c.value !== "All").map((c) => {
                const isActive = selectedCategory === c.value
                const { Icon } = c
                return (
                  <button
                    key={c.label}
                    onClick={() => setSelectedCategory(c.value)}
                    className={cn(
                      "flex items-center justify-between w-full text-xs text-left py-1.5 px-2 rounded-lg transition-colors select-none cursor-pointer gap-2",
                      isActive
                        ? "text-primary font-bold bg-primary/5"
                        : "text-body hover:text-ink hover:bg-surface-soft"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Icon
                        className={cn(
                          "size-3.5 shrink-0",
                          isActive ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      {c.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                      ({ALL_CATALOGUE_PRODUCTS.filter((p) => p.category === c.value).length})
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── Right: Grid top bar + Product Cards ─────────────────────── */}
          <div className="lg:col-span-9 space-y-4">
            {/* Status Bar */}
            <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-white border border-border/80 shadow-2xs">
              <div className="flex items-center gap-2">
                {/* Mobile Filter Sheet */}
                <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
                  <SheetTrigger
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-ink hover:bg-surface-soft"
                    render={<Button variant="outline" size="sm" />}
                  >
                    <Filter className="size-3 text-primary" />
                    <span>Filters</span>
                    {selectedDeployments.length > 0 && (
                      <Badge className="size-4 p-0 text-[10px] flex items-center justify-center bg-primary text-white">
                        {selectedDeployments.length}
                      </Badge>
                    )}
                  </SheetTrigger>

                  <SheetContent side="right" className="w-[300px] p-6 space-y-6">
                    <SheetHeader>
                      <SheetTitle className="text-base text-ink">Refine SAP Products</SheetTitle>
                      <SheetDescription className="text-xs text-muted-foreground">
                        Filter by deployment architecture and solution family.
                      </SheetDescription>
                    </SheetHeader>

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-ink uppercase tracking-wider">Deployment</h4>
                      {(["Cloud", "On-Premises", "Hybrid"] as ProductDeployment[]).map((dep) => (
                        <div key={dep} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`m-dep-${dep}`}
                              checked={selectedDeployments.includes(dep)}
                              onCheckedChange={() => handleToggleDeployment(dep)}
                            />
                            <label htmlFor={`m-dep-${dep}`} className="text-xs text-body">{dep}</label>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            ({deploymentCounts[dep]})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-border pt-4 flex gap-2">
                      <Button size="sm" className="w-full" onClick={() => setMobileFilterOpen(false)}>
                        Apply Filters ({filteredProducts.length})
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleResetFilters}>
                        Reset
                      </Button>
                    </div>
                  </SheetContent>
                </Sheet>

                <span className="text-xs text-muted-foreground">
                  Showing <strong className="text-ink font-semibold">{displayedProducts.length}</strong> of{" "}
                  {filteredProducts.length} Products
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

            {/* Product Card Grid — key forces re-render + CSS animation on filter change */}
            {displayedProducts.length > 0 ? (
              <>
                <div
                  key={animKey}
                  className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4"
                >
                  {displayedProducts.map((product, i) => (
                    <div
                      key={product.id}
                      data-product-card={product.id}
                      className="card-appear group relative flex flex-col justify-between p-4 rounded-2xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-all outline-none"
                      style={{ animationDelay: `${i * 40}ms` }}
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
                          <h3 className="text-sm font-bold text-ink group-hover:text-primary transition-colors tracking-tight line-clamp-1">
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
                          className="text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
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
                    </div>
                  ))}
                </div>

                {/* View Full Catalogue */}
                <div className="pt-4 flex justify-center">
                  <Button
                    size="lg"
                    variant="outline"
                    className="gap-2 rounded-full px-6 border-border/80 bg-white hover:bg-surface-soft text-ink hover:text-primary text-xs font-semibold shadow-xs"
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
                    Try adjusting your search query, clearing filters, or browsing by all solution categories.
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
