"use client"

import * as React from "react"
import { Check, ChevronDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"

export interface SelectOption {
  value: string
  label: string
}

/**
 * A searchable single-select built on a native button + listbox.
 *
 * Written rather than reached for off the shelf because this one has to work
 * on a long list (195 countries) with the keyboard and a screen reader, and
 * stay inside the site's own visual language. Type to filter, arrows to move,
 * Enter to choose, Escape to close.
 */
export function SearchableSelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder = "Select…",
  searchPlaceholder = "Type to search",
  required,
  error,
  hint,
  disabled,
  emptyText = "No matches.",
}: {
  id: string
  label: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  required?: boolean
  error?: string
  hint?: string
  disabled?: boolean
  emptyText?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(0)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const searchRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLUListElement>(null)

  const selected = options.find((option) => option.value === value)
  const term = query.trim().toLowerCase()
  const visible = React.useMemo(
    () => (term ? options.filter((option) => option.label.toLowerCase().includes(term)) : options),
    [options, term]
  )

  // Close on an outside click or a focus that leaves the control.
  React.useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open])

  // The search field is the useful place to land, not the list. Opening state
  // is reset by `openList` rather than here: a state reset belongs in the
  // event that caused it, not in an effect reacting to the result.
  React.useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => searchRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  const openList = React.useCallback(() => {
    setQuery("")
    setActive(Math.max(0, options.findIndex((option) => option.value === value)))
    setOpen(true)
  }, [options, value])

  React.useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active, open])

  const choose = (option: SelectOption) => {
    onChange(option.value)
    setOpen(false)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      setOpen(false)
      return
    }
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, visible.length - 1))
      return
    }
    if (event.key === "ArrowUp") {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
      return
    }
    if (event.key === "Enter" && visible[active]) {
      event.preventDefault()
      choose(visible[active])
    }
  }

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className="space-y-1.5" ref={rootRef}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-destructive">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>

      <div className="relative">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          // `aria-invalid` is not supported on role=button; the error is
          // announced through aria-describedby instead.
          aria-describedby={describedBy}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={(event) => {
            if (!open && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
              event.preventDefault()
              openList()
            }
          }}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-sm transition-[border-color,box-shadow]",
            "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15",
            error ? "border-destructive/60 focus-visible:border-destructive" : "border-[#dbe2ee] hover:border-[#c8d2e4] focus-visible:border-primary",
            disabled && "cursor-not-allowed bg-[#f4f6fb] text-muted-foreground"
          )}
        >
          <span className={cn("truncate", selected ? "text-ink" : "text-[#9aa4b8]")}>{selected?.label ?? placeholder}</span>
          <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-[#8f9ab0] transition-transform", open && "rotate-180")} />
        </button>

        {open && (
          <div className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-[#dbe2ee] bg-white shadow-[0_16px_40px_-16px_rgba(17,26,58,0.28)]">
            <div className="relative border-b border-[#edf1f7]">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9ab0]" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActive(0)
                }}
                onKeyDown={onKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={`${id}-listbox`}
                className="h-10 w-full bg-transparent pl-9 pr-3 text-sm text-ink outline-none placeholder:text-[#9aa4b8]"
              />
            </div>
            <ul
              id={`${id}-listbox`}
              ref={listRef}
              role="listbox"
              aria-label={label}
              className="max-h-60 overflow-y-auto overscroll-contain py-1"
              data-lenis-prevent
            >
              {visible.length === 0 ? (
                <li className="px-3.5 py-3 text-center text-[13px] text-muted-foreground">{emptyText}</li>
              ) : (
                visible.map((option, index) => {
                  const isSelected = option.value === value
                  return (
                    <li key={option.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-index={index}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => choose(option)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[13.5px] transition-colors",
                          index === active ? "bg-[#f1f5fd] text-ink" : "text-body hover:bg-[#f6f8fd]",
                          isSelected && "font-semibold text-ink"
                        )}
                      >
                        <span className="truncate">{option.label}</span>
                        {isSelected && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {error ? (
        <p id={`${id}-error`} className="text-[12.5px] font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
