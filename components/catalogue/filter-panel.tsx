"use client"

import * as React from "react"
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

export interface FilterOption {
  value: string
  label: string
  count: number
}

export interface FilterGroup {
  id: string
  title: string
  options: FilterOption[]
  selected: string[]
  onToggle: (value: string) => void
  /** Optional one-line explanation under the group title. */
  hint?: string
}

interface FilterPanelProps {
  groups: FilterGroup[]
  activeCount: number
  onClear: () => void
  /** Unique prefix so desktop and sheet instances never share input ids. */
  idPrefix: string
  className?: string
  footer?: React.ReactNode
}

/**
 * Catalogue refinement panel: collapsible groups of checkbox facets with live
 * counts computed from the product data. Options with zero matches stay visible
 * but muted (and are disabled unless already selected) so the layout never jumps.
 */
export function FilterPanel({ groups, activeCount, onClear, idPrefix, className, footer }: FilterPanelProps) {
  return (
    <div className={cn("rounded-[1.5rem] border border-border/80 bg-white shadow-[0_1px_2px_rgba(16,43,117,0.04)]", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <span className="flex items-center gap-2.5 text-sm font-bold text-ink">
          <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
          Refine results
          {activeCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white tabular-nums">
              {activeCount}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={onClear}
          disabled={activeCount === 0}
          className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-primary transition-opacity hover:underline disabled:pointer-events-none disabled:opacity-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          Clear all
        </button>
      </div>

      <div className="divide-y divide-border/70">
        {groups.map((group) => (
          <details key={group.id} open className="group/facet px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-[11px] font-bold uppercase tracking-[0.14em] text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
              <span>
                {group.title}
                {group.selected.length > 0 && <span className="ml-1.5 text-primary">· {group.selected.length}</span>}
              </span>
              <ChevronDown className="size-4 text-muted-foreground transition-transform duration-300 group-open/facet:rotate-180" aria-hidden="true" />
            </summary>
            {group.hint && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{group.hint}</p>}
            <ul className="mt-3.5 space-y-1">
              {group.options.map((option) => {
                const id = `${idPrefix}-${group.id}-${option.value}`.replace(/[^a-zA-Z0-9-]/g, "-")
                const checked = group.selected.includes(option.value)
                const empty = option.count === 0 && !checked
                return (
                  <li key={option.value}>
                    <label
                      htmlFor={id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 transition-colors",
                        checked ? "bg-brand-mist" : "hover:bg-brand-mist/60",
                        empty && "cursor-not-allowed opacity-45 hover:bg-transparent"
                      )}
                    >
                      <Checkbox
                        id={id}
                        checked={checked}
                        disabled={empty}
                        onCheckedChange={() => group.onToggle(option.value)}
                        className="size-[18px] rounded-[5px] bg-white"
                      />
                      <span className={cn("min-w-0 flex-1 truncate text-[13.5px]", checked ? "font-semibold text-ink" : "text-body")}>
                        {option.label}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{option.count}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </div>
      {footer && <div className="border-t border-border/70 px-5 py-4">{footer}</div>}
    </div>
  )
}
