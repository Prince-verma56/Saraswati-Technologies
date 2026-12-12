"use client"

import * as React from "react"
import { AnimatePresence, LayoutGroup, motion } from "motion/react"
import Link from "next/link"
import { ArrowUpRight, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { Button } from "@/components/ui/button"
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
import { ProductCardBody, productCardClassName } from "@/components/catalogue/product-card"
import { usePointerOrigin } from "@/hooks/use-pointer-origin"
import { FilterPanel, type FilterGroup } from "@/components/catalogue/filter-panel"
import { useQuickAdd } from "@/hooks/use-quick-add"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { queryProducts, CATALOGUE_DEPLOYMENTS } from "@/data/catalogue/products-repository"
import { useCatalogue } from "@/components/providers/catalogue-provider"
import type { ProductCategory, ProductDeployment } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

const FAMILIES: ProductCategory[] = [
  "ERP Solutions",
  "Database & Platform",
  "Analytics & BI",
  "Industry Solutions",
  "Add-Ons & Tools",
]

const DEPLOYMENT_LABELS: Record<ProductDeployment, string> = {
  Cloud: "Cloud (SaaS)",
  "On-Premises": "On-Premises",
  Hybrid: "Hybrid",
}

type SortOrder = "name-asc" | "name-desc" | "featured"

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function HomeProductExplorer({ eyebrow = "Our Products", heading = "Explore our SAP products" }: { eyebrow?: string; heading?: string } = {}) {
  const onAdd = useQuickAdd()
  const pointerOrigin = usePointerOrigin<HTMLElement>()
  const prefersReducedMotion = useReducedMotion()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [families, setFamilies] = React.useState<ProductCategory[]>([])
  const [deployments, setDeployments] = React.useState<ProductDeployment[]>([])
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("featured")
  const [sheetOpen, setSheetOpen] = React.useState(false)

  const catalogue = useCatalogue()

  const queryResult = React.useMemo(
    () =>
      queryProducts({
        products: catalogue,
        query: searchQuery,
        categories: families,
        deployments,
        sort: sortOrder,
        page: 1,
        // 12 previews make complete rows at 2, 3 and 4 columns; the full
        // catalogue stays one click away and keeps every product.
        pageSize: 12,
      }),
    [catalogue, searchQuery, families, deployments, sortOrder]
  )

  const products = queryResult.products
  const activeCount = families.length + deployments.length + (searchQuery.trim() ? 1 : 0)

  const resetFilters = () => {
    setSearchQuery("")
    setFamilies([])
    setDeployments([])
    setSortOrder("featured")
  }

  const groups: FilterGroup[] = [
    {
      id: "deployment",
      title: "Deployment",
      options: CATALOGUE_DEPLOYMENTS.map((value) => ({
        value,
        label: DEPLOYMENT_LABELS[value],
        count: queryResult.counts.deployments[value] ?? 0,
      })),
      selected: deployments,
      onToggle: (value) => setDeployments((current) => toggle(current, value as ProductDeployment)),
    },
    {
      id: "family",
      title: "Solution family",
      options: FAMILIES.map((value) => ({
        value,
        label: value,
        count: queryResult.counts.categories[value] ?? 0,
      })),
      selected: families,
      onToggle: (value) => setFamilies((current) => toggle(current, value as ProductCategory)),
    },
  ]

  const chips = [
    ...(searchQuery.trim() ? [{ key: "q", label: `“${searchQuery.trim()}”`, onRemove: () => setSearchQuery("") }] : []),
    ...deployments.map((value) => ({ key: `d-${value}`, label: DEPLOYMENT_LABELS[value], onRemove: () => setDeployments((c) => c.filter((v) => v !== value)) })),
    ...families.map((value) => ({ key: `f-${value}`, label: value, onRemove: () => setFamilies((c) => c.filter((v) => v !== value)) })),
  ]

  const ease = [0.16, 1, 0.3, 1] as const
  const transition = {
    layout: { duration: prefersReducedMotion ? 0 : 0.5, ease },
    opacity: { duration: prefersReducedMotion ? 0 : 0.3 },
    y: { duration: prefersReducedMotion ? 0 : 0.5, ease },
    scale: { duration: prefersReducedMotion ? 0 : 0.4, ease },
  }

  return (
    <section id="products" data-analytics-section="home.product-explorer" data-analytics-label="Product Explorer" className="atmo-products section-y w-full" aria-labelledby="home-products-heading">
      <Container>
        <SectionHeading
          eyebrow={eyebrow}
          id="home-products-heading"
          title={heading}
          description={`${catalogue.length} verified SAP platforms, modules and managed server environments.`}
          actions={
            <label htmlFor="home-product-search" className="relative block w-full md:w-[22rem]">
              <span className="sr-only">Search the SAP catalogue</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary" aria-hidden="true" />
              <input
                id="home-product-search"
                type="search"
                placeholder="Search products, modules or versions"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-12 w-full rounded-full border border-border bg-white pl-11 pr-11 text-sm text-ink shadow-[0_6px_18px_-12px_rgba(16,43,117,0.35)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-primary/50 focus:shadow-[0_0_0_4px_rgba(23,107,255,0.12)] [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-brand-mist hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </label>
          }
        />

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-10">
          {/* Desktop sidebar */}
          {/* The filter rail scrolls on its own when it is taller than the viewport, but it
              deliberately carries NO `overscroll-contain`: it is not a modal. With
              containment, reaching its top or bottom with the pointer over it stopped the
              page from scrolling at all — Lenis treats a contained scroller at its limit as
              owning the gesture, and containment then blocks the browser from chaining to
              the page. Chaining is exactly what this rail needs. */}
          <aside data-motion="slideIn" data-motion-from="left" className="sticky top-32 hidden self-start lg:block max-h-[calc(100svh-9.5rem)] overflow-y-auto rounded-[1.5rem] [scrollbar-width:thin] [scrollbar-color:rgba(16,43,117,0.18)_transparent]" aria-label="Product filters">
            <FilterPanel idPrefix="home-desktop" groups={groups} activeCount={activeCount} onClear={resetFilters} />
          </aside>

          <div className="min-w-0">
            {/* Toolbar: one row, nothing wraps */}
            <div data-motion="softReveal" className="flex items-center gap-3 rounded-2xl border border-border/80 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(16,43,117,0.04)]">
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-border px-3.5 text-[13px] font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary lg:hidden"
                  render={<button type="button" />}
                >
                  <SlidersHorizontal className="size-3.5 text-primary" />
                  Filters
                  {activeCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{activeCount}</span>
                  )}
                </SheetTrigger>
                <SheetContent side="right" data-lenis-prevent className="w-[min(90vw,380px)] overflow-y-auto bg-background p-0">
                  <SheetHeader className="border-b border-border/70 px-5 py-4">
                    <SheetTitle className="text-base text-ink">Filter SAP products</SheetTitle>
                    <SheetDescription className="text-xs">Counts update as you combine filters.</SheetDescription>
                  </SheetHeader>
                  <div className="p-4">
                    <FilterPanel idPrefix="home-sheet" groups={groups} activeCount={activeCount} onClear={resetFilters} />
                  </div>
                  <div className="sticky bottom-0 border-t border-border/70 bg-background/95 p-4 backdrop-blur">
                    <Button className="h-11 w-full rounded-full" onClick={() => setSheetOpen(false)}>
                      Show {queryResult.totalMatches} systems
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>

              <p className="min-w-0 flex-1 truncate whitespace-nowrap text-[13px] text-muted-foreground" aria-live="polite">
                <strong className="font-semibold text-ink">{queryResult.totalMatches}</strong> <span className="hidden sm:inline">matching </span>systems
              </p>

              <Select value={sortOrder} onValueChange={(value) => setSortOrder(value as SortOrder)}>
                <SelectTrigger aria-label="Sort products" className="h-9 w-[9.75rem] shrink-0 whitespace-nowrap rounded-full bg-white text-[12.5px]">
                  <SelectValue placeholder="Sort by">
                    {(value: string) => (value === "name-asc" ? "Name (A–Z)" : value === "name-desc" ? "Name (Z–A)" : "Featured first")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="end" sideOffset={6}>
                  <SelectItem value="featured">Featured first</SelectItem>
                  <SelectItem value="name-asc">Name (A–Z)</SelectItem>
                  <SelectItem value="name-desc">Name (Z–A)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Active filter chips */}
            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-primary"
                    aria-label={`Remove filter ${chip.label}`}
                  >
                    {chip.label}
                    <X className="size-3" />
                  </button>
                ))}
                <button type="button" onClick={resetFilters} className="ml-1 text-xs font-semibold text-primary hover:underline">
                  Clear all
                </button>
              </div>
            )}

            {products.length > 0 ? (
              <LayoutGroup id="home-catalogue-products">
                <div data-motion="staggerReveal" data-motion-children="cardWipe" className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-3 2xl:grid-cols-4">
                  <AnimatePresence initial={false} mode="popLayout">
                    {products.map((product, index) => (
                      <motion.article
                        key={product.slug}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1, transition: { ...transition, delay: prefersReducedMotion ? 0 : Math.min(index, 5) * 0.04 } }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94, transition: { duration: 0.22 } }}
                        transition={transition}
                        {...pointerOrigin}
                        data-product-card={product.id}
                        className={cn(productCardClassName, "w-[80vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none")}
                      >
                        <ProductCardBody product={product} onAdd={onAdd} />
                      </motion.article>
                    ))}
                  </AnimatePresence>
                </div>
              </LayoutGroup>
            ) : (
              <div className="mt-5 flex flex-col items-center rounded-[1.75rem] border border-dashed border-primary/25 bg-white/70 px-6 py-14 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-mist text-primary">
                  <Search className="size-6" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-ink">No systems match those filters</h3>
                <p className="mt-1.5 max-w-sm text-sm text-body/80">Remove a filter or clear the search — or open the full catalogue.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button variant="outline" className="rounded-full" onClick={resetFilters}>
                    <RotateCcw className="size-3.5" /> Reset filters
                  </Button>
                  <Button className="rounded-full" render={<Link href="/products" />}>Open full catalogue</Button>
                </div>
              </div>
            )}

            <div className="mt-8 flex justify-center sm:justify-start">
              <Button
                size="lg"
                className="h-12 gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-white hover:bg-primary"
                render={<Link href="/products" />}
              >
                View all {catalogue.length} systems
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
