"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

export interface ToolbarFilter {
  name: string
  label: string
  options: { value: string; label: string }[]
  /** Label of the "no filter" option. */
  allLabel?: string
}

/**
 * URL-driven list controls: debounced search, select filters and optional date
 * range. Every change resets pagination; the server re-queries from the URL, so
 * lists are shareable and the back button works.
 */
export function ListToolbar({
  searchPlaceholder = "Search…",
  filters = [],
  dateRange = false,
  children,
}: {
  searchPlaceholder?: string
  filters?: ToolbarFilter[]
  dateRange?: boolean
  children?: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, startTransition] = React.useTransition()
  const [query, setQuery] = React.useState(params.get("q") ?? "")

  const update = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString())
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      next.delete("page")
      const search = next.toString()
      startTransition(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }))
    },
    [params, pathname, router]
  )

  React.useEffect(() => {
    if ((params.get("q") ?? "") === query) return
    const timer = setTimeout(() => update({ q: query.trim() || null }), 350)
    return () => clearTimeout(timer)
  }, [query, params, update])

  const hasFilters = Boolean(params.get("q") || filters.some((filter) => params.get(filter.name)) || params.get("from") || params.get("to"))
  const control = "h-9 rounded-lg border border-[#dfe5ef] bg-white px-3 text-[13px] text-ink outline-none transition-colors focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"

  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
      <label className="relative min-w-0 flex-1 lg:max-w-sm">
        <span className="sr-only">Search</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9ab0]" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          className={cn(control, "w-full pl-9 pr-9")}
        />
        {pending && <Loader2 aria-label="Updating results" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-primary" />}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((filter) => (
          <label key={filter.name} className="min-w-0">
            <span className="sr-only">{filter.label}</span>
            <select value={params.get(filter.name) ?? ""} onChange={(event) => update({ [filter.name]: event.target.value || null })} className={cn(control, "pr-8")}>
              <option value="">{filter.allLabel ?? `All ${filter.label.toLowerCase()}`}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        {dateRange && (
          <>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              From
              <input type="date" value={params.get("from") ?? ""} onChange={(event) => update({ from: event.target.value || null })} className={control} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              To
              <input type="date" value={params.get("to") ?? ""} onChange={(event) => update({ to: event.target.value || null })} className={control} />
            </label>
          </>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery("")
              startTransition(() => router.replace(pathname, { scroll: false }))
            }}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-[#eef2f8] hover:text-ink"
          >
            <X className="size-3.5" />
            Clear
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
