"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface ServicesIndexProps {
  items: { id: string; label: string }[]
}

/** Sticky chapter index with scroll-spy (the chapter crossing 35 % of the viewport is active). */
export function ServicesIndex({ items }: ServicesIndexProps) {
  const [active, setActive] = React.useState(items[0]?.id)

  React.useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((element): element is HTMLElement => element !== null)
    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: "-35% 0px -60% 0px" }
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [items])

  return (
    <nav aria-label="Services on this page" className="rounded-[1.5rem] border border-border/80 bg-white p-3">
      <p className="text-eyebrow px-3 pb-3 pt-2 text-muted-foreground">On this page</p>
      <ol className="space-y-0.5">
        {items.map((item, index) => {
          const isActive = active === item.id
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors duration-300",
                  isActive ? "bg-ink text-white" : "text-body hover:bg-brand-mist hover:text-ink"
                )}
              >
                <span className={cn("font-mono text-[11px] tabular-nums", isActive ? "text-white/60" : "text-primary")}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="font-semibold leading-snug">{item.label}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
