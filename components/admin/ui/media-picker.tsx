"use client"

import * as React from "react"
import Image from "next/image"
import { Check, ImageIcon, ImagePlus, Loader2, Search, Upload, X } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { searchMediaAction } from "@/app/admin/_actions/media"
import { formatBytes, MEDIA_CATEGORIES, MEDIA_CATEGORY_LABELS, type MediaCategory, type MediaSummary } from "@/lib/admin/validation/media"
import { cn } from "@/lib/utils"
import { FieldShell, inputClass } from "./fields"
import { ACCEPT_ATTRIBUTE, uploadFile } from "./upload"

export function MediaThumb({ media, className }: { media: Pick<MediaSummary, "url" | "altText" | "mimeType"> | null; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg border border-[#e3e8f2] bg-[repeating-conic-gradient(#f3f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]", className)}>
      {media ? (
        <Image src={media.url} alt={media.altText} fill unoptimized sizes="240px" className="object-contain" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-[#b4bfd4]">
          <ImageIcon className="size-6" />
        </span>
      )}
    </div>
  )
}

/**
 * Selects an image from the media library or uploads a new one (with a
 * preview and alt text before saving). Stores the asset id in the form.
 */
export function MediaPicker({
  label,
  value,
  media,
  onChange,
  error,
  hint,
  requiredToPublish,
  category = "general",
  canUpload = true,
}: {
  label: string
  value: string | null
  media: MediaSummary | null
  onChange: (id: string | null, media: MediaSummary | null) => void
  error?: string
  hint?: React.ReactNode
  requiredToPublish?: boolean
  category?: MediaCategory
  canUpload?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  const current = value ? media : null
  return (
    <FieldShell id={id} label={label} required={requiredToPublish} error={error} hint={hint}>
      <div className={cn("flex items-center gap-3 rounded-xl border bg-white p-2.5", error ? "border-destructive/60" : "border-[#dbe2ee]")}>
        <MediaThumb media={current} className="h-16 w-24 shrink-0" />
        <div className="min-w-0 flex-1">
          {current ? (
            <>
              <p className="truncate text-[13px] font-semibold text-ink">{current.displayName}</p>
              <p className={cn("truncate text-xs", current.altText ? "text-muted-foreground" : "text-[#9a5b00]")}>
                {current.altText ? `Alt: ${current.altText}` : "No alt text yet — add it in the Media Library"}
              </p>
            </>
          ) : value ? (
            <p className="truncate text-[13px] text-muted-foreground">Built-in image {value.startsWith("/") ? value : ""}</p>
          ) : (
            <p className="text-[13px] text-muted-foreground">No image selected</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {/* The name starts with the visible word (WCAG 2.5.3) and still says which image it sets. */}
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            aria-label={`${value ? "Change" : "Choose"} ${label.toLowerCase()}`}
            onClick={() => setOpen(true)}
          >
            <ImagePlus className="size-3.5" />
            {value ? "Change" : "Choose"}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="icon-sm" className="rounded-lg" aria-label={`Remove ${label.toLowerCase()}`} onClick={() => onChange(null, null)}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <MediaLibraryDialog
        open={open}
        onOpenChange={setOpen}
        category={category}
        canUpload={canUpload}
        selectedId={value}
        onSelect={(asset) => {
          onChange(asset.id, asset)
          setOpen(false)
        }}
      />
    </FieldShell>
  )
}

export function MediaLibraryDialog({
  open,
  onOpenChange,
  onSelect,
  selectedId,
  category,
  canUpload,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (asset: MediaSummary) => void
  selectedId?: string | null
  category: MediaCategory
  canUpload: boolean
}) {
  const [tab, setTab] = React.useState<"library" | "upload">("library")
  const [query, setQuery] = React.useState("")
  const [filter, setFilter] = React.useState<MediaCategory | "">("")
  const [items, setItems] = React.useState<MediaSummary[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)

  const load = React.useCallback(async (nextPage: number, append: boolean) => {
    setLoading(true)
    const result = await searchMediaAction({ q: query || undefined, category: filter || undefined, page: nextPage })
    setLoading(false)
    if (!result.ok || !result.data) {
      toast.error(result.ok ? "Could not load media." : result.error)
      return
    }
    const data = result.data
    setItems((previous) => (append ? [...previous, ...data.items] : data.items))
    setTotal(data.total)
    setPage(nextPage)
  }, [query, filter])

  React.useEffect(() => {
    if (!open || tab !== "library") return
    const timer = setTimeout(() => void load(1, false), 250)
    return () => clearTimeout(timer)
  }, [open, tab, load])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,46rem)] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-[#edf1f7] px-5 py-4">
          <DialogTitle className="text-base font-semibold text-ink">Media Library</DialogTitle>
          <DialogDescription className="text-[13px] text-muted-foreground">Choose an existing image or upload a new one.</DialogDescription>
          <div role="tablist" className="mt-3 inline-flex w-fit rounded-lg bg-[#f1f4f9] p-1">
            {(["library", "upload"] as const).filter((value) => value === "library" || canUpload).map((value) => (
              <button
                key={value}
                role="tab"
                type="button"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={cn("rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors", tab === value ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink")}
              >
                {value === "library" ? "Library" : "Upload new"}
              </button>
            ))}
          </div>
        </DialogHeader>

        {tab === "library" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-col gap-2 border-b border-[#edf1f7] px-5 py-3 sm:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Search media</span>
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8f9ab0]" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or alt text" className={cn(inputClass, "h-9 pl-9")} />
              </label>
              <label>
                <span className="sr-only">Category</span>
                <select value={filter} onChange={(event) => setFilter(event.target.value as MediaCategory | "")} className={cn(inputClass, "h-9")}>
                  <option value="">All categories</option>
                  {MEDIA_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {MEDIA_CATEGORY_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {items.length === 0 && !loading ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No images match.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {items.map((asset) => {
                    const selected = asset.id === selectedId
                    return (
                      <li key={asset.id}>
                        <button
                          type="button"
                          onClick={() => onSelect(asset)}
                          className={cn(
                            "group w-full rounded-xl border p-1.5 text-left transition-[border-color,box-shadow] focus-visible:outline-2 focus-visible:outline-primary",
                            selected ? "border-primary ring-2 ring-primary/20" : "border-[#e3e8f2] hover:border-primary/40"
                          )}
                        >
                          <div className="relative">
                            <MediaThumb media={asset} className="aspect-[4/3] w-full" />
                            {selected && (
                              <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-white">
                                <Check className="size-3" />
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 truncate px-0.5 text-[12.5px] font-semibold text-ink">{asset.displayName}</p>
                          <p className="truncate px-0.5 text-[11px] text-muted-foreground">
                            {asset.width && asset.height ? `${asset.width}×${asset.height} · ` : ""}
                            {formatBytes(asset.sizeBytes)}
                          </p>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {loading && (
                <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Loading…
                </p>
              )}
              {!loading && items.length < total && (
                <div className="mt-4 flex justify-center">
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => void load(page + 1, true)}>
                    Load more
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <UploadPanel
            defaultCategory={category}
            onUploaded={(asset) => {
              toast.success("Image uploaded.")
              onSelect(asset)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

/** File selection with a local preview, alt text and category before uploading. */
export function UploadPanel({ defaultCategory, onUploaded }: { defaultCategory: MediaCategory; onUploaded: (asset: MediaSummary) => void }) {
  const [file, setFile] = React.useState<File | null>(null)
  const [altText, setAltText] = React.useState("")
  const [category, setCategory] = React.useState<MediaCategory>(defaultCategory)
  const [error, setError] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState(false)

  const preview = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  React.useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const choose = (selected: File | undefined) => {
    setError(null)
    if (!selected) return
    if (!ACCEPT_ATTRIBUTE.split(",").includes(selected.type)) {
      setError("Choose a PNG, JPEG, WebP or SVG image.")
      return
    }
    if (selected.size > 8 * 1024 * 1024) {
      setError("Images must be 8 MB or smaller.")
      return
    }
    setFile(selected)
  }

  return (
    <div className="grid gap-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          choose(event.dataTransfer.files[0])
        }}
        className="relative flex min-h-52 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[#d3dcea] bg-[#f8fafd] p-4 text-center transition-colors hover:border-primary/50"
      >
        {preview ? (
          <Image src={preview} alt="Preview of the selected file" fill unoptimized className="object-contain p-2" />
        ) : (
          <>
            <Upload className="size-6 text-primary" />
            <span className="text-sm font-semibold text-ink">Drop an image or click to browse</span>
            <span className="text-xs text-muted-foreground">PNG, JPEG, WebP or SVG · up to 8 MB</span>
          </>
        )}
        <input type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" onChange={(event) => choose(event.target.files?.[0])} />
      </label>
      <div className="space-y-4">
        {file && (
          <p className="truncate text-[13px] text-muted-foreground">
            <span className="font-semibold text-ink">{file.name}</span> · {formatBytes(file.size)}
          </p>
        )}
        <FieldShell id="upload-alt" label="Alt text" hint="Describe what the image shows for people using screen readers. Required before content using it can be published.">
          <textarea id="upload-alt" rows={3} value={altText} maxLength={300} onChange={(event) => setAltText(event.target.value)} className={cn(inputClass, "py-2")} />
        </FieldShell>
        <FieldShell id="upload-category" label="Category">
          <select id="upload-category" value={category} onChange={(event) => setCategory(event.target.value as MediaCategory)} className={cn(inputClass, "h-10")}>
            {MEDIA_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {MEDIA_CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
        </FieldShell>
        {error && <p className="text-[13px] font-medium text-destructive">{error}</p>}
        <Button
          type="button"
          className="w-full rounded-lg"
          disabled={!file || uploading}
          onClick={async () => {
            if (!file) return
            setUploading(true)
            const result = await uploadFile(file, { altText, category })
            setUploading(false)
            if (!result.ok) setError(result.error)
            else onUploaded(result.asset)
          }}
        >
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {uploading ? "Uploading…" : "Upload image"}
        </Button>
      </div>
    </div>
  )
}
