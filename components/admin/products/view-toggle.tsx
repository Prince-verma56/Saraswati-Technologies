"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { LayoutGrid, Rows3 } from "lucide-react"
import { cn } from "@/lib/utils"

const VIEWS = [
  { value: "grid", label: "Grid view", icon: LayoutGrid },
  { value: "table", label: "Table view", icon: Rows3 },
] as const

/**
 * Grid / table switch. The choice lives in the URL rather than in component
 * state so the page stays server-rendered, shareable and back-button correct —
 * the same approach `ListToolbar` takes for search and filters.
 */
export function ViewToggle({ view }: { view: "grid" | "table" }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const select = (next: string) => {
    const search = new URLSearchParams(params.toString())
    // Grid is the default, so it is left out of the URL entirely.
    if (next === "grid") search.delete("view")
    else search.set("view", next)
    const query = search.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  return (
    <div role="group" aria-label="Result layout" className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[#dfe5ef] bg-[#f6f8fc] p-0.5">
      {VIEWS.map((option) => {
        const Icon = option.icon
        const active = view === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => select(option.value)}
            className={cn(
              "flex h-full items-center gap-1.5 rounded-[7px] px-2.5 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transition-none",
              active ? "bg-white text-ink shadow-[0_1px_2px_rgba(17,26,58,0.08)]" : "text-muted-foreground hover:text-ink"
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            <span className="sr-only sm:not-sr-only">{option.value === "grid" ? "Grid" : "Table"}</span>
            <span className="sr-only">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
