"use client"

import * as React from "react"
import { AnimatePresence, LayoutGroup, motion } from "motion/react"
import { useSearchParams, usePathname } from "next/navigation"
import { ChevronLeft, ChevronRight, RotateCcw, Search, Server, SlidersHorizontal, X } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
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
import {
  queryProducts,
  CATALOGUE_CATEGORIES,
  CATALOGUE_DEPLOYMENTS,
} from "@/data/catalogue/products-repository"
import { useCatalogue } from "@/components/providers/catalogue-provider"
import type { ProductCategory, ProductDeployment } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

interface CatalogueExplorerProps {
  initialCategory?: ProductCategory | "All"
  initialDeployment?: ProductDeployment | "All"
  title?: string
  subtitle?: string
}

type SortOrder = "name-asc" | "name-desc" | "featured"

const FAMILIES = CATALOGUE_CATEGORIES.filter((value): value is ProductCategory => value !== "All")

const DEPLOYMENT_LABELS: Record<ProductDeployment, string> = {
  Cloud: "SAP Cloud Server",
  "On-Premises": "On-Premises Server",
  Hybrid: "Hybrid",
}

const SORT_LABELS: Record<SortOrder, string> = {
  featured: "Featured first",
  "name-asc": "Name (A–Z)",
  "name-desc": "Name (Z–A)",
}

function isFamily(value: string): value is ProductCategory {
  return (FAMILIES as string[]).includes(value)
}

function isDeployment(value: string): value is ProductDeployment {
  return (CATALOGUE_DEPLOYMENTS as string[]).includes(value)
}

export function CatalogueExplorer({
  initialCategory,
  initialDeployment,
  title = "Find the right SAP system for your business",
  subtitle = "Explore SAP platforms, infrastructure environments, enterprise applications and specialised modules.",
}: CatalogueExplorerProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const onAdd = useQuickAdd()
  const pointerOrigin = usePointerOrigin<HTMLElement>()
  const prefersReducedMotion = useReducedMotion()
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const resultsRef = React.useRef<HTMLDivElement>(null)

  // ── URL state (shareable, back/forward safe) ─────────────────────────────
  const urlQuery = searchParams.get("q") || ""
  const categoryParam = searchParams.get("category")
  const families: ProductCategory[] = React.useMemo(() => {
    if (categoryParam) return categoryParam.split(",").filter(isFamily)
    return initialCategory && initialCategory !== "All" ? [initialCategory] : []
  }, [categoryParam, initialCategory])
  const deploymentsParam = searchParams.get("deployments") ?? searchParams.get("deployment")
  const deployments: ProductDeployment[] = React.useMemo(() => {
    if (deploymentsParam) return deploymentsParam.split(",").filter(isDeployment)
    return initialDeployment && initialDeployment !== "All" ? [initialDeployment] : []
  }, [deploymentsParam, initialDeployment])
  const featuredOnly = searchParams.get("featured") === "1"
  const sortParam = searchParams.get("sort")
  const sortOrder: SortOrder = sortParam === "name-asc" || sortParam === "name-desc" ? sortParam : "featured"
  const currentPage = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1)

  // Instant typing, synced back when the URL changes externally (history/reset).
  const [searchQuery, setSearchQuery] = React.useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = React.useState(urlQuery)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setSearchQuery(urlQuery)
  }

  const updateUrl = React.useCallback(
    (updates: {
      q?: string
      families?: ProductCategory[]
      deployments?: ProductDeployment[]
      featured?: boolean
      sort?: SortOrder
      page?: number
    }) => {
      const params = new URLSearchParams()
      const nextQ = updates.q ?? searchQuery
      const nextFamilies = updates.families ?? families
      const nextDeployments = updates.deployments ?? deployments
      const nextFeatured = updates.featured ?? featuredOnly
      const nextSort = updates.sort ?? sortOrder
      const nextPage = updates.page ?? 1

      if (nextQ.trim()) params.set("q", nextQ.trim())
      if (nextFamilies.length > 0) params.set("category", nextFamilies.join(","))
      if (nextDeployments.length > 0) params.set("deployments", nextDeployments.join(","))
      if (nextFeatured) params.set("featured", "1")
      if (nextSort !== "featured") params.set("sort", nextSort)
      if (nextPage > 1) params.set("page", String(nextPage))

      const qs = params.toString()
      // Native history update: Next keeps useSearchParams in sync, but no route render,
      // Suspense fallback or transition runs — so the reader keeps their scroll position.
      window.history.pushState(null, "", qs ? `${pathname}?${qs}` : pathname)
    },
    [searchQuery, families, deployments, featuredOnly, sortOrder, pathname]
  )

  // Published products, from the database through the site layout.
  const catalogue = useCatalogue()

  const queryResult = React.useMemo(
    () =>
      queryProducts({
        products: catalogue,
        query: searchQuery,
        categories: families,
        deployments,
        featuredOnly,
        sort: sortOrder,
        page: currentPage,
        pageSize: 12,
      }),
    [catalogue, searchQuery, families, deployments, featuredOnly, sortOrder, currentPage]
  )

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

  const resetFilters = () => {
    setSearchQuery("")
    window.history.pushState(null, "", pathname)
  }

  const goToPage = (page: number) => {
    updateUrl({ page })
    const top = resultsRef.current?.getBoundingClientRect().top
    if (top !== undefined && top < 0) {
      resultsRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" })
    }
  }

  const activeCount = families.length + deployments.length + (featuredOnly ? 1 : 0) + (searchQuery.trim() ? 1 : 0)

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
      onToggle: (value) => isDeployment(value) && updateUrl({ deployments: toggle(deployments, value) }),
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
      onToggle: (value) => isFamily(value) && updateUrl({ families: toggle(families, value) }),
    },
    {
      id: "status",
      title: "Catalogue status",
      hint: "Systems highlighted in Saraswati's catalogue.",
      options: [{ value: "featured", label: "Featured systems", count: queryResult.counts.featured }],
      selected: featuredOnly ? ["featured"] : [],
      onToggle: () => updateUrl({ featured: !featuredOnly }),
    },
  ]

  const chips = [
    ...(searchQuery.trim()
      ? [{ key: "q", label: `“${searchQuery.trim()}”`, onRemove: () => { setSearchQuery(""); updateUrl({ q: "" }) } }]
      : []),
    ...deployments.map((value) => ({ key: `d-${value}`, label: DEPLOYMENT_LABELS[value], onRemove: () => updateUrl({ deployments: deployments.filter((v) => v !== value) }) })),
    ...families.map((value) => ({ key: `f-${value}`, label: value, onRemove: () => updateUrl({ families: families.filter((v) => v !== value) }) })),
    ...(featuredOnly ? [{ key: "featured", label: "Featured systems", onRemove: () => updateUrl({ featured: false }) }] : []),
  ]

  const ease = [0.16, 1, 0.3, 1] as const
  const transition = {
    layout: { duration: prefersReducedMotion ? 0 : 0.5, ease },
    opacity: { duration: prefersReducedMotion ? 0 : 0.3 },
    y: { duration: prefersReducedMotion ? 0 : 0.5, ease },
    scale: { duration: prefersReducedMotion ? 0 : 0.4, ease },
  }

  const firstShown = queryResult.products.length > 0 ? (queryResult.currentPage - 1) * queryResult.pageSize + 1 : 0
  const lastShown = Math.min(queryResult.currentPage * queryResult.pageSize, queryResult.totalMatches)

  return (
    <div className="w-full pb-24">
      {/* Masthead */}
      <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-brand-mist/80 to-background pb-12 pt-14 sm:pb-14 sm:pt-16 lg:pt-20">
        <div aria-hidden="true" className="nf-grid absolute inset-0 -z-0 opacity-60" />
        <Container className="relative">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
            <div className="lg:col-span-7">
              <p className="text-eyebrow mb-5 flex items-center gap-2.5 text-primary">
                SAP product catalogue
              </p>
              <h1 data-motion="lines" className="text-masthead max-w-[18ch] text-ink">
                {title}
              </h1>
            </div>
            <div data-motion="softReveal" className="lg:col-span-5">
              <p className="text-lead text-body">{subtitle}</p>
              <label htmlFor="catalogue-search" className="relative mt-6 block">
                <span className="sr-only">Search the SAP product catalogue</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="catalogue-search"
                  type="search"
                  placeholder="Search by name, module or version"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value)
                    updateUrl({ q: event.target.value })
                  }}
                  className="h-13 w-full rounded-full border border-border bg-white pl-11 pr-4 text-sm text-ink shadow-[0_8px_22px_-14px_rgba(16,43,117,0.4)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-primary/50 focus:shadow-[0_0_0_4px_rgba(23,107,255,0.12)] [&::-webkit-search-cancel-button]:hidden"
                />
              </label>
            </div>
          </div>

          {/* Family tabs: one scrollable row, never wraps */}
          <nav aria-label="Browse by solution family" className="no-scrollbar -mx-4 mt-10 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {(["All", ...FAMILIES] as const).map((value) => {
              const selected = value === "All" ? families.length === 0 : families.length === 1 && families[0] === value
              const count = queryResult.counts.categories[value] ?? 0
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => updateUrl({ families: value === "All" ? [] : [value] })}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13px] font-semibold transition-[background-color,border-color,color] duration-300",
                    selected ? "border-ink bg-ink text-white" : "border-border bg-white text-ink hover:border-primary/40 hover:text-primary"
                  )}
                >
                  {value === "All" ? "All systems" : value}
                  <span className={cn("rounded-full px-1.5 font-mono text-[10px] leading-5 tabular-nums", selected ? "bg-white/15 text-white" : "bg-brand-mist text-muted-foreground")}>
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>
        </Container>
      </section>

      <Container className="pt-10">
        <div className="grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-10">
          {/* Capped to the viewport so every filter stays reachable while browsing results. */}
          {/* The filter rail scrolls on its own when it is taller than the viewport, but it
              deliberately carries NO `overscroll-contain`: it is not a modal. With
              containment, reaching its top or bottom with the pointer over it stopped the
              page from scrolling at all — Lenis treats a contained scroller at its limit as
              owning the gesture, and containment then blocks the browser from chaining to
              the page. Chaining is exactly what this rail needs. */}
          <aside className="sticky top-24 hidden self-start lg:block max-h-[calc(100svh-7.5rem)] overflow-y-auto rounded-[1.5rem] [scrollbar-width:thin] [scrollbar-color:rgba(16,43,117,0.18)_transparent]" aria-label="Catalogue filters">
            <FilterPanel
              idPrefix="catalogue-desktop"
              groups={groups}
              activeCount={activeCount}
              onClear={resetFilters}
              footer={
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Charges cover hosting and Basis support. Systems operate under SAP NCL licensing.{" "}
                  <LineLink href="/policies/disclaimer" className="font-semibold text-primary">Disclaimer</LineLink>
                </p>
              }
            />
          </aside>

          <div ref={resultsRef} id="catalogue-results" className="min-w-0 scroll-mt-28">
            <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(16,43,117,0.04)]">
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
                    <SheetTitle className="text-base text-ink">Filter the catalogue</SheetTitle>
                    <SheetDescription className="text-xs">Counts update as you combine filters.</SheetDescription>
                  </SheetHeader>
                  <div className="p-4">
                    <FilterPanel idPrefix="catalogue-sheet" groups={groups} activeCount={activeCount} onClear={resetFilters} />
                  </div>
                  <div className="sticky bottom-0 border-t border-border/70 bg-background/95 p-4 backdrop-blur">
                    <Button className="h-11 w-full rounded-full" onClick={() => setSheetOpen(false)}>
                      Show {queryResult.totalMatches} systems
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>

              <p className="min-w-0 flex-1 truncate whitespace-nowrap text-[13px] text-muted-foreground" aria-live="polite">
                <strong className="font-semibold text-ink">{firstShown}–{lastShown}</strong> of {queryResult.totalMatches}
                <span className="hidden sm:inline"> SAP environments</span>
              </p>

              <Select value={sortOrder} onValueChange={(value) => updateUrl({ sort: value as SortOrder })}>
                <SelectTrigger aria-label="Sort systems" className="h-9 w-[9.75rem] shrink-0 whitespace-nowrap rounded-full bg-white text-[12.5px]">
                  <SelectValue placeholder="Sort by">{(value: string) => SORT_LABELS[value as SortOrder] ?? "Featured first"}</SelectValue>
                </SelectTrigger>
                <SelectContent align="end" sideOffset={6}>
                  {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
                    <SelectItem key={key} value={key}>{SORT_LABELS[key]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      chip.onRemove()
                      requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }))
                    }}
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

            <LayoutGroup id="catalogue-products">
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                <AnimatePresence initial={false} mode="popLayout">
                  {queryResult.products.length > 0 ? (
                    queryResult.products.map((product, index) => (
                      <motion.article
                        key={product.slug}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1, transition: { ...transition, delay: prefersReducedMotion ? 0 : Math.min(index, 8) * 0.035 } }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94, transition: { duration: 0.22 } }}
                        transition={transition}
                        {...pointerOrigin}
                        data-product-card={product.id}
                        className={productCardClassName}
                      >
                        <ProductCardBody product={product} onAdd={onAdd} />
                      </motion.article>
                    ))
                  ) : (
                    <motion.div
                      key="catalogue-empty-state"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                      className="col-span-full flex flex-col items-center rounded-[1.75rem] border border-dashed border-primary/25 bg-white/70 px-6 py-16 text-center"
                    >
                      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-mist text-primary">
                        <Server className="size-6" />
                      </span>
                      <h2 className="mt-5 text-lg font-bold text-ink">No SAP environments match</h2>
                      <p className="mt-1.5 max-w-sm text-sm text-body/80">Remove a filter or try a broader search term such as “S/4HANA” or “HANA”.</p>
                      <Button variant="outline" className="mt-6 rounded-full" onClick={resetFilters}>
                        <RotateCcw className="size-3.5" /> Reset all filters
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </LayoutGroup>

            {/* On a narrow phone the page numbers are the part that gives way:
                they scroll inside their own row so the two controls either side
                keep their full size and nothing leaves the page. */}
            {queryResult.totalPages > 1 && (
              <nav aria-label="Catalogue pages" className="mt-10 flex items-center justify-between gap-2 border-t border-border/70 pt-6 sm:gap-3">
                <Button
                  variant="outline"
                  aria-label="Previous page"
                  className="h-10 shrink-0 gap-1.5 rounded-full px-3 sm:px-4"
                  disabled={queryResult.currentPage <= 1}
                  onClick={() => goToPage(queryResult.currentPage - 1)}
                >
                  <ChevronLeft className="size-4" /> <span className="hidden sm:inline">Previous</span>
                </Button>
                <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto sm:gap-1.5">
                  {Array.from({ length: queryResult.totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => goToPage(page)}
                      aria-current={page === queryResult.currentPage ? "page" : undefined}
                      className={cn(
                        "size-9 shrink-0 rounded-full text-sm font-semibold tabular-nums transition-colors sm:size-10",
                        page === queryResult.currentPage ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-border hover:ring-primary/40"
                      )}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  aria-label="Next page"
                  className="h-10 shrink-0 gap-1.5 rounded-full px-3 sm:px-4"
                  disabled={queryResult.currentPage >= queryResult.totalPages}
                  onClick={() => goToPage(queryResult.currentPage + 1)}
                >
                  <span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" />
                </Button>
              </nav>
            )}
          </div>
        </div>
      </Container>
    </div>
  )
}
