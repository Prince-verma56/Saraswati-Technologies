"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/** Accessible tab strip (arrow keys move between tabs). */
export function EditorTabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; badge?: React.ReactNode; disabled?: boolean }[]; value: T; onChange: (value: T) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-[#e3e8f2]">
      {tabs.map((tab, index) => (
        <button
          key={tab.value}
          ref={(node) => {
            refs.current[index] = node
          }}
          role="tab"
          type="button"
          aria-selected={value === tab.value}
          tabIndex={value === tab.value ? 0 : -1}
          disabled={tab.disabled}
          onClick={() => onChange(tab.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
            const direction = event.key === "ArrowRight" ? 1 : -1
            const enabled = tabs.map((item, i) => ({ item, i })).filter(({ item }) => !item.disabled)
            const position = enabled.findIndex(({ i }) => i === index)
            const next = enabled[(position + direction + enabled.length) % enabled.length]
            onChange(next.item.value)
            refs.current[next.i]?.focus()
          }}
          className={cn(
            "relative -mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
            value === tab.value ? "border-primary text-ink" : "border-transparent text-muted-foreground hover:text-ink"
          )}
        >
          {tab.label}
          {tab.badge}
        </button>
      ))}
    </div>
  )
}
