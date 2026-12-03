"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { inputClass } from "./fields"

export function move<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function RowControls({ index, count, onMove, onRemove, label }: { index: number; count: number; onMove: (to: number) => void; onRemove: () => void; label: string }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button type="button" variant="ghost" size="icon-sm" className="rounded-md" disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Move ${label} ${index + 1} up`}>
        <ArrowUp className="size-3.5" />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" className="rounded-md" disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Move ${label} ${index + 1} down`}>
        <ArrowDown className="size-3.5" />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" className="rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={onRemove} aria-label={`Remove ${label} ${index + 1}`}>
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  )
}

/** Editable list of short text items (features, skills, responsibilities). */
export function StringListEditor({
  label,
  itemLabel,
  items,
  onChange,
  max = 16,
  maxLength = 200,
  error,
  hint,
  requiredToPublish,
  placeholder,
}: {
  label: string
  itemLabel: string
  items: string[]
  onChange: (items: string[]) => void
  max?: number
  maxLength?: number
  error?: string
  hint?: React.ReactNode
  requiredToPublish?: boolean
  placeholder?: string
}) {
  const groupId = React.useId()
  return (
    <fieldset className="space-y-2" aria-describedby={error ? `${groupId}-error` : undefined}>
      <legend className="text-[13px] font-semibold text-ink">
        {label}
        {requiredToPublish && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
      </legend>
      {hint && <p className="text-[12.5px] text-muted-foreground">{hint}</p>}
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-2">
            <GripVertical aria-hidden="true" className="size-4 shrink-0 text-[#c3ccdb]" />
            <input
              value={item}
              maxLength={maxLength}
              aria-label={`${itemLabel} ${index + 1}`}
              placeholder={placeholder}
              onChange={(event) => onChange(items.map((value, i) => (i === index ? event.target.value : value)))}
              className={cn(inputClass, "h-9")}
            />
            <RowControls index={index} count={items.length} label={itemLabel.toLowerCase()} onMove={(to) => onChange(move(items, index, to))} onRemove={() => onChange(items.filter((_, i) => i !== index))} />
          </li>
        ))}
      </ul>
      {items.length < max && (
        <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => onChange([...items, ""])}>
          <Plus className="size-3.5" /> Add {itemLabel.toLowerCase()}
        </Button>
      )}
      {error && (
        <p id={`${groupId}-error`} className="text-[12.5px] font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}

/** Generic repeater for structured items; each item is rendered by the caller. */
export function Repeater<T>({
  label,
  itemLabel,
  items,
  onChange,
  create,
  render,
  max = 12,
  error,
  hint,
  requiredToPublish,
}: {
  label: string
  itemLabel: string
  items: T[]
  onChange: (items: T[]) => void
  create: () => T
  render: (item: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode
  max?: number
  error?: string
  hint?: React.ReactNode
  requiredToPublish?: boolean
}) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="text-[13px] font-semibold text-ink">
        {label}
        {requiredToPublish && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
      </legend>
      {hint && <p className="text-[12.5px] text-muted-foreground">{hint}</p>}
      <ol className="space-y-2.5">
        {items.map((item, index) => (
          <li key={index} className="rounded-xl border border-[#e3e8f2] bg-[#fbfcfe] p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                {itemLabel} {index + 1}
              </span>
              <RowControls index={index} count={items.length} label={itemLabel.toLowerCase()} onMove={(to) => onChange(move(items, index, to))} onRemove={() => onChange(items.filter((_, i) => i !== index))} />
            </div>
            <div className="grid gap-3">{render(item, (patch) => onChange(items.map((value, i) => (i === index ? { ...value, ...patch } : value))), index)}</div>
          </li>
        ))}
      </ol>
      {items.length === 0 && <p className="rounded-lg border border-dashed border-[#d9e1ee] px-3 py-4 text-center text-[13px] text-muted-foreground">No {itemLabel.toLowerCase()}s yet.</p>}
      {items.length < max && (
        <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => onChange([...items, create()])}>
          <Plus className="size-3.5" /> Add {itemLabel.toLowerCase()}
        </Button>
      )}
      {error && <p className="text-[12.5px] font-medium text-destructive">{error}</p>}
    </fieldset>
  )
}
