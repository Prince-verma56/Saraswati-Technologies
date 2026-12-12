"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Dialog } from "@base-ui/react/dialog"
import { ArrowRight, ArrowUpRight, Clock, CornerDownLeft, Search, X } from "lucide-react"
import { type CatalogueProduct, type ProductCategory } from "@/data/catalogue/products-data"
import { useCatalogue } from "@/components/providers/catalogue-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { announceNavigationStart } from "@/components/animation/route-progress"
import { closeSearch, setSearchOpen, useSearchOpen } from "@/components/search/search-store"
import { cn } from "@/lib/utils"

const RECENT_KEY = "saraswati-recent-searches"
const MAX_RESULTS = 6

const FAMILIES: ProductCategory[] = ["ERP Solutions", "Database & Platform", "Analytics & BI", "Industry Solutions", "Add-Ons & Tools"]

/** Suggested terms; each shows its real match count from the catalogue (terms with no matches are dropped). */
const SUGGESTED_TERMS = ["S/4HANA", "HANA", "ECC", "Success Factor", "BTP", "Cloud", "On-Premises"]

function matches(product: CatalogueProduct, query: string) {
  const haystack = `${product.title} ${product.shortDescription} ${product.category} ${product.deployment} ${product.slug.replace(/-/g, " ")}`.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token))
}

/** Title hits rank above description-only hits; featured systems break ties. */
function searchProducts(query: string, catalogue: CatalogueProduct[]) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return catalogue.filter((product) => matches(product, q))
    .map((product) => {
      const title = product.title.toLowerCase()
      // Whole-word title hits ("SAP HANA" for "hana") outrank partial ones ("S/4HANA").
      const wholeWord = title.split(/[^a-z0-9]+/).includes(q)
      const score = (title.startsWith(q) ? 4 : title.includes(q) ? 3 : 1) + (wholeWord ? 1.5 : 0) + (product.featured ? 0.5 : 0)
      return { product, score }
    })
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product)
}

/**
 * Suggestions, family counts and the featured strip, derived per render.
 *
 * These were module constants computed from the build-time array, so they
 * could never reflect a product the owner published. They are cheap to derive
 * and the catalogue identity is stable, so a memo per mount is enough.
 */
function deriveFacets(catalogue: CatalogueProduct[]) {
  return {
    suggestions: SUGGESTED_TERMS.map((term) => ({ term, count: searchProducts(term, catalogue).length })).filter((item) => item.count > 0),
    familyCounts: FAMILIES.map((family) => ({ family, count: catalogue.filter((product) => product.category === family).length })),
    featured: catalogue.filter((product) => product.featured).slice(0, 4),
  }
}

function readRecent(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]")
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 5) : []
  } catch {
    return []
  }
}

function saveRecent(term: string) {
  const clean = term.trim()
  if (!clean) return
  try {
    const next = [clean, ...readRecent().filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 5)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Storage unavailable: recent searches are simply not remembered.
  }
}

function Thumb({ product, size = "md" }: { product: CatalogueProduct; size?: "md" | "lg" }) {
  const src = getProductImage(product.slug)
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-brand-ice ring-1 ring-primary/10", size === "lg" ? "size-14" : "size-12")}>
      {src ? <Image src={src} alt="" fill sizes="56px" className="object-contain p-1.5" /> : <Search className="size-4 text-muted-foreground" />}
    </span>
  )
}

/**
 * Global command-style search. Mounted once in the site layout; opened from the
 * header, the mobile menu or Ctrl/⌘ K. Searches the shared catalogue in memory,
 * shows real product renders, supports arrow-key navigation, and hands off to
 * /search?q= for the full results page.
 */
export function SearchOverlay() {
  const open = useSearchOpen()
  const router = useRouter()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(-1)
  const [recent, setRecent] = React.useState<string[]>([])
  const catalogue = useCatalogue()
  const { suggestions: SUGGESTIONS, familyCounts: FAMILY_COUNTS, featured: FEATURED } = React.useMemo(
    () => deriveFacets(catalogue),
    [catalogue]
  )
  const deferredQuery = React.useDeferredValue(query)
  const results = React.useMemo(() => searchProducts(deferredQuery, catalogue), [deferredQuery, catalogue])
  const visible = deferredQuery.trim() ? results.slice(0, MAX_RESULTS) : FEATURED
  const listId = "search-overlay-options"

  // Global shortcut: Ctrl/⌘ K (ignored while typing in other editable fields).
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return
      const target = event.target as HTMLElement | null
      const editable = target?.closest("input, textarea, select, [contenteditable='true']")
      if (editable && editable !== inputRef.current) return
      event.preventDefault()
      setSearchOpen(!open)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const handleOpenChange = (next: boolean) => setSearchOpen(next)

  // Reset transient state each time the overlay opens.
  const [lastOpen, setLastOpen] = React.useState(open)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) {
      setQuery("")
      setActive(-1)
      setRecent(readRecent())
    }
  }

  const go = (href: string, pathname: string) => {
    closeSearch()
    announceNavigationStart(pathname)
    router.push(href)
  }

  const selectProduct = (product: CatalogueProduct) => {
    if (query.trim()) saveRecent(query)
    go(`/products/${product.slug}`, `/products/${product.slug}`)
  }

  const submitQuery = (term = query) => {
    const clean = term.trim()
    if (!clean) return
    saveRecent(clean)
    go(`/search?q=${encodeURIComponent(clean)}`, "/search")
  }

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActive((index) => (visible.length === 0 ? -1 : (index + 1) % visible.length))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActive((index) => (visible.length === 0 ? -1 : index <= 0 ? visible.length - 1 : index - 1))
    } else if (event.key === "Enter") {
      event.preventDefault()
      if (active >= 0 && visible[active]) selectProduct(visible[active])
      else submitQuery()
    }
  }

  const showingResults = Boolean(deferredQuery.trim())

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[70] bg-brand-night/35 backdrop-blur-[6px] transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          initialFocus={inputRef}
          data-lenis-prevent
          className={cn(
            "fixed z-[71] flex flex-col overflow-hidden bg-white outline-none",
            "inset-0 pt-[env(safe-area-inset-top)] sm:inset-auto sm:left-1/2 sm:top-[10vh] sm:max-h-[78vh] sm:w-[min(820px,calc(100vw-2rem))] sm:-translate-x-1/2 sm:rounded-[1.75rem]",
            "sm:shadow-[0_40px_90px_-30px_rgba(7,21,47,0.55)] sm:ring-1 sm:ring-white/70",
            "transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
            "data-[starting-style]:translate-y-4 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0",
            "data-[ending-style]:translate-y-2 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0"
          )}
        >
          {/* Header + input */}
          <div className="border-b border-border/70 bg-gradient-to-b from-brand-mist to-white px-4 pb-4 pt-4 sm:px-6 sm:pt-5">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-eyebrow flex items-center gap-2.5 text-primary">
                Search the SAP catalogue
              </Dialog.Title>
              <Dialog.Close
                className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-white px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-ink"
                aria-label="Close search"
              >
                <kbd className="hidden font-mono text-[10px] sm:inline">Esc</kbd>
                <X className="size-3.5" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">
              Type to search SAP products. Use the arrow keys to move between suggestions and Enter to open one.
            </Dialog.Description>
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                aria-expanded={visible.length > 0}
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? `search-option-${active}` : undefined}
                aria-autocomplete="list"
                placeholder="Search S/4HANA, ECC, HANA, SuccessFactors…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(-1)
                }}
                onKeyDown={onInputKeyDown}
                className="h-14 w-full rounded-2xl border border-border bg-white pl-12 pr-12 text-base text-ink shadow-[0_10px_30px_-18px_rgba(16,43,117,0.45)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-primary/50 focus:shadow-[0_0_0_4px_rgba(23,107,255,0.12)] sm:h-16 sm:text-lg [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("")
                    inputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-brand-mist hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            {showingResults ? (
              <div key="results">
                <p className="search-item-in mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground" aria-live="polite">
                  {results.length === 0 ? "No matching systems" : `${results.length} matching system${results.length === 1 ? "" : "s"}`}
                </p>
                {results.length === 0 ? (
                  <div className="search-item-in rounded-2xl border border-dashed border-primary/25 bg-brand-mist/50 px-5 py-8 text-center">
                    <p className="font-semibold text-ink">Nothing matches “{deferredQuery.trim()}”.</p>
                    <p className="mt-1 text-sm text-body/80">Try a module name like “HANA”, or browse a family below.</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {SUGGESTIONS.slice(0, 4).map(({ term }) => (
                        <button key={term} type="button" onClick={() => setQuery(term)} className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary/40 hover:text-primary">
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <ul id={listId} role="listbox" aria-label="Matching SAP systems" className="space-y-1.5">
                    {visible.map((product, index) => (
                      <li
                        key={product.slug}
                        id={`search-option-${index}`}
                        role="option"
                        aria-selected={active === index}
                        style={{ "--i": index } as React.CSSProperties}
                        className="search-item-in"
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setActive(index)}
                          onClick={() => selectProduct(product)}
                          className={cn(
                            "group flex w-full items-center gap-4 rounded-2xl px-3 py-2.5 text-left transition-colors duration-200",
                            active === index ? "bg-brand-mist ring-1 ring-primary/20" : "hover:bg-brand-mist/70"
                          )}
                        >
                          <Thumb product={product} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-bold text-ink">{product.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-body/75">
                              {product.category} · {product.deployment}
                            </span>
                          </span>
                          <ArrowUpRight className={cn("size-4 shrink-0 transition-[color,transform] duration-300", active === index ? "translate-x-0.5 -translate-y-0.5 text-primary" : "text-ink/30")} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div key="initial" className="grid gap-7 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-8">
                <div className="space-y-6">
                  {recent.length > 0 && (
                    <section className="search-item-in" style={{ "--i": 0 } as React.CSSProperties}>
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Recent</h3>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {recent.map((term) => (
                          <button key={term} type="button" onClick={() => setQuery(term)} className="inline-flex items-center gap-1.5 rounded-full bg-brand-mist px-3 py-1.5 text-xs font-semibold text-ink hover:bg-primary hover:text-white">
                            <Clock className="size-3" />
                            {term}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  <section className="search-item-in" style={{ "--i": 1 } as React.CSSProperties}>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Suggested searches</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {SUGGESTIONS.map(({ term, count }) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          {term}
                          <span className="font-mono text-[10px] text-muted-foreground">{count}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                  <section className="search-item-in" style={{ "--i": 2 } as React.CSSProperties}>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Browse by family</h3>
                    <ul className="mt-2">
                      {FAMILY_COUNTS.map(({ family, count }) => (
                        <li key={family}>
                          <Link
                            href={`/products?category=${encodeURIComponent(family)}`}
                            onClick={() => closeSearch()}
                            className="group flex items-center justify-between rounded-xl px-2 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-mist"
                          >
                            {family}
                            <span className="flex items-center gap-2 text-xs text-muted-foreground">
                              {count}
                              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
                <section className="search-item-in" style={{ "--i": 3 } as React.CSSProperties}>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Featured systems</h3>
                  <ul id={listId} role="listbox" aria-label="Featured SAP systems" className="mt-3 space-y-1.5">
                    {FEATURED.map((product, index) => (
                      <li key={product.slug} id={`search-option-${index}`} role="option" aria-selected={active === index}>
                        <button
                          type="button"
                          onMouseEnter={() => setActive(index)}
                          onClick={() => selectProduct(product)}
                          className={cn(
                            "group flex w-full items-center gap-4 rounded-2xl px-3 py-2.5 text-left transition-colors duration-200",
                            active === index ? "bg-brand-mist ring-1 ring-primary/20" : "hover:bg-brand-mist/70"
                          )}
                        >
                          <Thumb product={product} size="lg" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-bold text-ink">{product.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-body/75">{product.category} · {product.deployment}</span>
                          </span>
                          <ArrowUpRight className="size-4 shrink-0 text-ink/30 transition-colors group-hover:text-primary" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-brand-mist/40 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            <p className="hidden items-center gap-3 text-[11px] text-muted-foreground sm:flex">
              <span className="inline-flex items-center gap-1"><kbd className="rounded border border-border bg-white px-1 font-mono">↑</kbd><kbd className="rounded border border-border bg-white px-1 font-mono">↓</kbd> navigate</span>
              <span className="inline-flex items-center gap-1"><kbd className="rounded border border-border bg-white px-1 font-mono"><CornerDownLeft className="inline size-3" /></kbd> open</span>
              <span className="inline-flex items-center gap-1"><kbd className="rounded border border-border bg-white px-1 font-mono">Esc</kbd> close</span>
            </p>
            <button
              type="button"
              onClick={() => (query.trim() ? submitQuery() : go("/search", "/search"))}
              className="ml-auto inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-xs font-bold text-white transition-colors hover:bg-primary"
            >
              {query.trim() ? `View all results for “${query.trim()}”` : "Open full search"}
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
