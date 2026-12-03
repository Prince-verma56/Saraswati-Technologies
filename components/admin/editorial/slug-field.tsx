"use client"

import * as React from "react"
import { Wand2 } from "lucide-react"
import { slugify } from "@/lib/admin/validation/editorial"
import { cn } from "@/lib/utils"
import { FieldShell, inputClass } from "../ui/fields"

/** URL slug with its public path prefix, generated from the title on request. */
export function SlugField({
  prefix,
  value,
  onChange,
  title,
  error,
  publishedSlug,
}: {
  prefix: string
  value: string
  onChange: (value: string) => void
  title: string
  error?: string
  publishedSlug?: string | null
}) {
  const id = React.useId()
  const changed = Boolean(publishedSlug && value && value !== publishedSlug)
  return (
    <FieldShell
      id={id}
      label="URL slug"
      error={error}
      hint={changed ? `Publishing will move this page from ${prefix}${publishedSlug}; the old address will redirect.` : "Lowercase words separated by hyphens."}
    >
      <div className={cn("flex items-stretch overflow-hidden rounded-lg border bg-white focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15", error ? "border-destructive" : "border-[#dbe2ee]")}>
        <span className="flex items-center border-r border-[#e3e8f2] bg-[#f6f8fc] px-3 font-mono text-[12.5px] text-muted-foreground">{prefix}</span>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase().replace(/\s+/g, "-"))}
          aria-invalid={Boolean(error) || undefined}
          className={cn(inputClass, "h-10 rounded-none border-0 font-mono text-[13px] shadow-none focus-visible:ring-0")}
          maxLength={120}
          spellCheck={false}
        />
        <button
          type="button"
          onClick={() => onChange(slugify(title))}
          disabled={!title}
          className="flex items-center gap-1 border-l border-[#e3e8f2] px-3 text-[12px] font-semibold text-primary transition-colors hover:bg-[#f3f7ff] disabled:opacity-40"
          title="Generate from title"
        >
          <Wand2 className="size-3.5" /> <span className="hidden sm:inline">From title</span>
        </button>
      </div>
    </FieldShell>
  )
}
