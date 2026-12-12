"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Clock } from "lucide-react"
import { RANGE_OPTIONS } from "@/lib/server/analytics/range-options"
import { AutoRefresh } from "./auto-refresh"
import { cn } from "@/lib/utils"

/**
 * The date range, and which traffic is counted.
 *
 * In the URL rather than in component state, so a report can be linked,
 * bookmarked and reloaded, and so every page on the dashboard reads the same
 * selection without a provider threading it through.
 *
 * One row, above the charts.
 */
export function RangeFilter({
  current,
  classification,
  counts,
  timezone,
  updatedAt,
}: {
  current: string
  classification: string
  counts: { visitor: number; internal: number; bot: number }
  timezone: string
  updatedAt: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params?.toString() ?? "")
    next.set(key, value)
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
  }

  const traffic = [
    { key: "visitor", label: "Real visitors", count: counts.visitor },
    { key: "internal", label: "Internal", count: counts.internal },
    { key: "bot", label: "Bots", count: counts.bot },
  ]

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#e4e9f2] bg-white px-4 py-3">
      <div className="flex flex-wrap items-center gap-1">
        {RANGE_OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setParam("range", option.key)}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors",
              current === option.key ? "bg-primary text-white" : "text-muted-foreground hover:bg-[#eef2f8] hover:text-ink"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <span aria-hidden className="hidden h-5 w-px bg-[#e4e9f2] sm:block" />

      <div className="flex flex-wrap items-center gap-1">
        {traffic.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setParam("traffic", option.key)}
            title={
              option.key === "visitor"
                ? "People. Staff and crawlers are excluded."
                : option.key === "internal"
                  ? "Administrators, local development and preview builds."
                  : "Recognised crawlers and automated tools."
            }
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors",
              classification === option.key ? "bg-[#eef2f8] font-semibold text-ink" : "text-muted-foreground hover:text-ink"
            )}
          >
            {option.label}
            <span className="ml-1.5 tabular-nums text-[11px] text-muted-foreground">{option.count}</span>
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-1">
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
          <Clock className="size-3" aria-hidden />
          {timezone} · rendered {updatedAt}
        </p>
        {/* Re-reads the database on an interval and whenever this tab is
            brought back, so figures recorded in another tab appear without a
            manual reload. */}
        <AutoRefresh seconds={20} />
      </div>
    </div>
  )
}
