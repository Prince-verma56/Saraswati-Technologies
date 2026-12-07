"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search, X } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
 *
 * Filters use the shared Base UI `Select` rather than a native `<select>`, so
 * every admin list gets the same keyboard handling, collision-aware placement
 * and open/close transition. "No filter" is the empty string, which keeps the
 * URL clean — an unset filter simply has no parameter.
 */

/** One control height and radius for the whole toolbar. */
const CONTROL = "h-9 rounded-lg border border-[#dfe5ef] bg-white text-[13px] text-ink"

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

  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
      {/* Search keeps its own line on small screens and a comfortable share of
          the row on large ones, so filters never squeeze it to nothing. */}
      <label className="relative min-w-0 flex-1 lg:max-w-xs xl:max-w-sm">
        <span className="sr-only">Search</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9ab0]" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          className={cn(
            CONTROL,
            "w-full pl-9 pr-9 outline-none transition-colors placeholder:text-[#9aa4b8]",
            "hover:border-[#c8d2e4] focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
          )}
        />
        {pending && <Loader2 aria-label="Updating results" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-primary" />}
      </label>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {filters.map((filter) => {
          const allLabel = filter.allLabel ?? `All ${filter.label.toLowerCase()}`
          const current = params.get(filter.name) ?? ""
          return (
            <Select key={filter.name} value={current} onValueChange={(value) => update({ [filter.name]: (value as string) || null })}>
              <SelectTrigger
                aria-label={filter.label}
                className={cn(
                  CONTROL,
                  "min-w-0 max-w-[12rem] gap-2 px-3 transition-colors hover:border-[#c8d2e4] focus-visible:border-primary focus-visible:ring-primary/15",
                  current && "border-primary/40 bg-primary/[0.04] font-semibold"
                )}
              >
                <SelectValue>
                  {(value: string) => filter.options.find((option) => option.value === value)?.label ?? allLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start" sideOffset={6} alignItemWithTrigger={false} className="min-w-(--anchor-width)">
                <SelectItem value="">{allLabel}</SelectItem>
                {filter.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        })}

        {dateRange && (
          <>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              From
              <input
                type="date"
                value={params.get("from") ?? ""}
                onChange={(event) => update({ from: event.target.value || null })}
                className={cn(CONTROL, "px-2.5 outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15")}
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              To
              <input
                type="date"
                value={params.get("to") ?? ""}
                onChange={(event) => update({ to: event.target.value || null })}
                className={cn(CONTROL, "px-2.5 outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15")}
              />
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
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-[#eef2f8] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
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
