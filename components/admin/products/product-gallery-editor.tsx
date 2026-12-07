"use client"

import * as React from "react"
import Image from "next/image"
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react"
import { MediaLibraryDialog, MediaThumb } from "@/components/admin/ui/media-picker"
import { inputClass } from "@/components/admin/ui/fields"
import { Button } from "@/components/ui/button"
import type { MediaSummary } from "@/lib/admin/validation/media"
import type { ProductInput } from "@/lib/admin/validation/product"
import { cn } from "@/lib/utils"

type GalleryItem = ProductInput["gallery"][number]

const MAX_IMAGES = 12

/**
 * Ordered product gallery.
 *
 * Images are shown, not listed as filenames: an administrator choosing what a
 * customer will see needs to see it too. Alt text sits under each thumbnail
 * because an image added here is usually the one that still has none.
 */
export function ProductGalleryEditor({
  gallery,
  media,
  onChange,
  onMediaResolved,
  error,
}: {
  gallery: GalleryItem[]
  media: Record<string, MediaSummary>
  onChange: (gallery: GalleryItem[]) => void
  onMediaResolved: (asset: MediaSummary | null) => void
  error?: string
}) {
  const [picking, setPicking] = React.useState(false)
  const full = gallery.length >= MAX_IMAGES

  const update = (index: number, patch: Partial<GalleryItem>) => {
    onChange(gallery.map((item, position) => (position === index ? { ...item, ...patch } : item)))
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= gallery.length) return
    const next = [...gallery]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-semibold text-ink">Gallery</p>
        <span className="text-[11.5px] tabular-nums text-muted-foreground">
          {gallery.length}/{MAX_IMAGES}
        </span>
      </div>
      <p className="text-[12.5px] leading-relaxed text-muted-foreground">
        Extra views shown on the product page, in this order. The main image above is always first.
      </p>

      {gallery.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {gallery.map((item, index) => {
            const asset = media[item.mediaRef]
            const preview = asset ?? (item.mediaRef.startsWith("/") ? { url: item.mediaRef, altText: item.altText, mimeType: "" } : null)
            return (
              <li key={`${item.mediaRef}-${index}`} className="space-y-2 rounded-xl border border-[#e3e8f2] bg-white p-2.5">
                <div className="relative">
                  {preview ? (
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#e3e8f2] bg-[#f4f6fb]">
                      <Image
                        src={preview.url}
                        alt={item.altText || "Gallery image"}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 20rem, 90vw"
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <MediaThumb media={null} className="aspect-[4/3] w-full" />
                  )}
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink shadow-sm">
                    {index + 1}
                  </span>
                </div>

                <input
                  value={item.altText}
                  onChange={(event) => update(index, { altText: event.target.value })}
                  maxLength={300}
                  placeholder="Describe this image"
                  aria-label={`Alt text for gallery image ${index + 1}`}
                  className={cn(inputClass, "h-9 text-[12.5px]")}
                />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                      aria-label={`Move image ${index + 1} earlier`}
                    >
                      <ArrowLeft className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      disabled={index === gallery.length - 1}
                      onClick={() => move(index, index + 1)}
                      aria-label={`Move image ${index + 1} later`}
                    >
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onChange(gallery.filter((_, position) => position !== index))}
                    aria-label={`Remove image ${index + 1}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Button type="button" variant="outline" size="sm" className="rounded-lg" disabled={full} onClick={() => setPicking(true)}>
        <ImagePlus className="size-3.5" />
        Add gallery image
      </Button>
      {full && <p className="text-[12px] text-muted-foreground">The gallery is full. Remove one to add another.</p>}
      {error && <p className="text-[12.5px] font-medium text-destructive">{error}</p>}

      <MediaLibraryDialog
        open={picking}
        onOpenChange={setPicking}
        category="products"
        canUpload
        onSelect={(asset) => {
          onMediaResolved(asset)
          // Alt text defaults to the library's, which is the accessible one.
          if (!gallery.some((item) => item.mediaRef === asset.id)) {
            onChange([...gallery, { mediaRef: asset.id, altText: asset.altText }])
          }
          setPicking(false)
        }}
      />
    </div>
  )
}
