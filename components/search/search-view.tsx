"use client"

import * as React from "react"
import { motion } from "motion/react"
import Link from "next/link"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import {
  ALL_CATALOGUE_PRODUCTS,
  ProductDeployment,
} from "@/data/catalogue/products-data"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { ProductImage } from "@/components/media/product-image"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Search,
  Server,
  ShoppingCart,
  X,
} from "lucide-react"

const POPULAR_SEARCHES = [
  "S/4HANA",
  "ECC 6.0",
  "HANA",
  "Cloud",
  "On-Premises",
  "Fiori",
  "Solution Manager",
  "Business One",
]

export function SearchView() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const urlQuery = searchParams.get("q") || ""
  const urlDeployment = (searchParams.get("deployment") as ProductDeployment | "All") || "All"

  const [query, setQuery] = React.useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = React.useState(urlQuery)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setQuery(urlQuery)
  }

  const [selectedDeployment, setSelectedDeployment] = React.useState<ProductDeployment | "All">(urlDeployment)
  const [prevUrlDeployment, setPrevUrlDeployment] = React.useState(urlDeployment)
  if (urlDeployment !== prevUrlDeployment) {
    setPrevUrlDeployment(urlDeployment)
    setSelectedDeployment(urlDeployment)
  }

  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()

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
      const cardEl = e.currentTarget.closest(`[data-search-card="${product.id}"]`)
      const sourceEl =
        (cardEl?.querySelector(
          `[data-search-image="${product.id}"]`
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

  const updateSearch = (newQuery: string, newDeployment: ProductDeployment | "All") => {
    const params = new URLSearchParams()
    if (newQuery.trim()) params.set("q", newQuery.trim())
    if (newDeployment !== "All") params.set("deployment", newDeployment)
    const str = params.toString()
    router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false })
  }

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    updateSearch(val, selectedDeployment)
  }

  const handlePillClick = (term: string) => {
    setQuery(term)
    updateSearch(term, selectedDeployment)
  }

  const handleDeploymentChange = (dep: ProductDeployment | "All") => {
    setSelectedDeployment(dep)
    updateSearch(query, dep)
  }

  const handleClear = () => {
    setQuery("")
    setSelectedDeployment("All")
    router.replace(pathname, { scroll: false })
  }

  // Filter products
  const matchingProducts = React.useMemo(() => {
    const q = query.toLowerCase().trim()
    return ALL_CATALOGUE_PRODUCTS.filter((product) => {
      const matchesText =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.deployment.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q)

      const matchesDep =
        selectedDeployment === "All" || product.deployment === selectedDeployment

      return matchesText && matchesDep
    })
  }, [query, selectedDeployment])

  return (
    <div className="space-y-8 text-left">
      {/* Header and Search Input */}
      <div className="space-y-4 max-w-2xl mx-auto text-center">
        <div className="inline-flex items-center gap-2">
          <span className="text-xs font-bold tracking-widest text-primary uppercase">
            Global Search
          </span>
        </div>

        <h1 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-ink tracking-tight">
          Find Any SAP System, Module, or Blueprint
        </h1>

        <p className="text-xs sm:text-sm text-muted-foreground">
          Real-time discovery across all 50+ verified SAP S/4HANA, ECC, HANA, and industry server environments.
        </p>

        {/* Search Input Box */}
        <div className="relative w-full max-w-xl mx-auto pt-2">
          <Input
            type="text"
            placeholder="Search by system name, version, or acronym (e.g. S/4HANA, ECC 6.0)..."
            value={query}
            onChange={handleQueryChange}
            className="h-12 pl-11 pr-10 rounded-2xl border-border bg-white text-xs sm:text-sm shadow-xs focus-visible:ring-primary"
          />
          <Search className="size-4 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none mt-1" />
          {query && (
            <button
              onClick={() => {
                setQuery("")
                updateSearch("", selectedDeployment)
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-ink mt-1"
              aria-label="Clear search query"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Popular Search Suggestions */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground">
          <span className="text-[11px] font-semibold text-ink">Popular:</span>
          {POPULAR_SEARCHES.map((term) => (
            <button
              key={term}
              onClick={() => handlePillClick(term)}
              className="px-2.5 py-0.5 rounded-full bg-surface hover:bg-surface-soft border border-border/70 text-[11px] font-medium text-ink transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Results Count Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-2xl bg-white border border-border/80 shadow-2xs">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground font-semibold">Deployment:</span>
          {(["All", "Cloud", "On-Premises", "Hybrid"] as const).map((dep) => (
            <button
              key={dep}
              onClick={() => handleDeploymentChange(dep)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                selectedDeployment === dep
                  ? "bg-primary text-white"
                  : "bg-surface hover:bg-surface-soft text-ink border border-border/60"
              }`}
            >
              {dep}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-muted-foreground">
            Showing <strong className="text-ink font-bold">{matchingProducts.length}</strong> matching system{matchingProducts.length === 1 ? "" : "s"}
          </span>
          {(query || selectedDeployment !== "All") && (
            <button
              onClick={handleClear}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Products Grid */}
      {matchingProducts.length > 0 ? (
        <div data-motion="softReveal" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {matchingProducts.map((product) => (
            <motion.div
              key={product.id}
              layout={!prefersReducedMotion}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: "easeOut" }}
              data-search-card={product.id}
              className="group flex flex-col justify-between p-4 rounded-2xl bg-white border border-border/80 shadow-2xs hover:shadow-card hover:border-primary/40 transition-all text-left"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-extrabold tracking-tight">
                    SAP
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground bg-surface-soft px-2 py-0.5 rounded-full">
                    {product.deployment}
                  </span>
                </div>

                <div
                  data-search-image={product.id}
                  className="relative w-full h-18 flex items-center justify-center mb-3"
                >
                  <ProductImage
                    slug={product.slug}
                    src={product.image || product.visualUrl}
                    title={product.title}
                    category={product.category}
                  />
                </div>

                <Link href={`/products/${product.slug}`}>
                  <h3 className="text-xs sm:text-sm font-bold text-ink group-hover:text-deep-blue transition-colors line-clamp-1">
                    {product.title}
                  </h3>
                </Link>
                <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-snug">
                  {product.shortDescription}
                </p>

                <div className="mt-3 pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-ink">Price:</span> Quote upon configuration
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-border/60 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs h-8 border-border hover:border-primary/40 hover:text-deep-blue"
                  render={<Link href={`/products/${product.slug}`} />}
                >
                  View Details
                </Button>
                <Button
                  size="sm"
                  className="size-8 p-0 shrink-0 bg-surface-soft text-ink hover:bg-primary hover:text-white"
                  onClick={(e) => handleQuickAdd(e, product)}
                  aria-label={`Add ${product.title} to bag`}
                  title="Add to Bag"
                >
                  <ShoppingCart className="size-3.5" />
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="p-14 text-center rounded-3xl bg-white border border-border shadow-xs space-y-4 max-w-md mx-auto">
          <div className="size-14 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-primary">
            <Server className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-ink">No Matching SAP Systems</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              We couldn&apos;t find any systems matching &ldquo;{query}&rdquo;. Try searching for broader terms like &ldquo;S/4HANA&rdquo;, &ldquo;ECC&rdquo;, or &ldquo;HANA&rdquo;.
            </p>
          </div>
          <Button
            size="sm"
            onClick={handleClear}
            className="text-xs font-semibold"
          >
            Clear Search & Show All
          </Button>
        </div>
      )}
    </div>
  )
}
