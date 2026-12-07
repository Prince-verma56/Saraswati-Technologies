"use client"

import * as React from "react"
import Image from "next/image"
import { ArrowRight, ImageIcon, ShoppingBag } from "lucide-react"
import { surface } from "@/components/admin/ui/primitives"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { PRODUCT_BADGE_LABELS, type ProductInput } from "@/lib/admin/validation/product"
import { cn } from "@/lib/utils"

const TABS = [
  { value: "card", label: "Card" },
  { value: "page", label: "Product page" },
] as const

type Tab = (typeof TABS)[number]["value"]

/**
 * Live preview of the product as the website will render it.
 *
 * It mirrors the public card's four bands — provenance, artwork, name, price
 * footer — and reuses the same `product-tile` surface, so what the
 * administrator checks here matches the catalogue rather than being a separate
 * admin-only design.
 *
 * It is driven by unsaved form state, which is why it takes explicit image and
 * price props instead of the public card's slug lookups: the artwork and the
 * price of a product being created are not in those maps yet.
 */
export function ProductPreview({
  data,
  media,
  priceSummary,
}: {
  data: ProductInput
  media: Record<string, MediaSummary>
  priceSummary: string
}) {
  const [tab, setTab] = React.useState<Tab>("card")

  const resolve = (ref: string | null): { url: string; alt: string } | null => {
    if (!ref) return null
    const asset = media[ref]
    if (asset) return { url: asset.url, alt: asset.altText }
    if (ref.startsWith("/")) return { url: ref, alt: "" }
    return null
  }

  const main = resolve(data.primaryImage)
  const gallery = data.gallery.map((item) => ({ ...resolve(item.mediaRef), altText: item.altText })).filter((item) => item.url)

  return (
    <section className={cn(surface, "overflow-hidden")} aria-label="Live preview">
      <header className="flex items-center justify-between gap-3 border-b border-[#edf1f7] px-4 py-3">
        <div>
          <h2 className="text-[13px] font-semibold text-ink">Live preview</h2>
          <p className="text-[11.5px] text-muted-foreground">Updates as you type. Not yet saved.</p>
        </div>
        <div role="tablist" aria-label="Preview surface" className="inline-flex rounded-lg bg-[#f1f4f9] p-1">
          {TABS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={tab === option.value}
              onClick={() => setTab(option.value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors",
                tab === option.value ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      {/* The catalogue's tinted field: the card's glass surface needs something
          behind it to read against, exactly as on the public page. */}
      <div className="bg-[linear-gradient(160deg,#eef3fb_0%,#f6f8fd_55%,#eef2fa_100%)] p-4">
        {tab === "card" ? (
          <CardPreview data={data} image={main} priceSummary={priceSummary} />
        ) : (
          <PagePreview data={data} image={main} gallery={gallery} priceSummary={priceSummary} />
        )}
      </div>
    </section>
  )
}

function Artwork({ image, title, className }: { image: { url: string; alt: string } | null; title: string; className?: string }) {
  if (!image) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white/60 text-[#b4bfd4]", className)}>
        <ImageIcon aria-hidden="true" className="size-6" />
        <span className="text-[11px] font-medium">No main image</span>
      </div>
    )
  }
  return (
    <div className={cn("relative", className)}>
      <Image
        src={image.url}
        alt={image.alt || title}
        fill
        unoptimized
        sizes="200px"
        className="object-contain drop-shadow-[0_10px_12px_rgba(16,43,117,0.22)]"
      />
    </div>
  )
}

function CardPreview({
  data,
  image,
  priceSummary,
}: {
  data: ProductInput
  image: { url: string; alt: string } | null
  priceSummary: string
}) {
  return (
    <article className="product-tile group relative mx-auto flex max-w-[20rem] flex-col rounded-[1.25rem] p-4">
      {/* Row 1 — provenance */}
      <div className="flex items-center justify-between gap-2">
        <Image src="/images/partners/sap.svg" alt="" aria-hidden="true" width={92} height={45} unoptimized className="h-[17px] w-auto shrink-0" />
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#e7effd] px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.1em] text-[#2b4b96] ring-1 ring-inset ring-[#c7d9f6]">
          {data.deployment}
        </span>
      </div>

      {/* Row 2 — artwork */}
      <Artwork image={image} title={data.title} className="mx-auto mt-3 h-[6.25rem] w-full max-w-[11rem]" />

      {/* Row 3 — name */}
      <div className="mt-3.5 flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 min-w-0 text-[15.5px] font-bold leading-snug tracking-[-0.02em] text-ink">
          {data.title || "Product name"}
        </h3>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#edf3ff] text-primary ring-1 ring-primary/15"
        >
          <ShoppingBag className="size-3.5" strokeWidth={2.2} />
        </span>
      </div>

      <p className="mt-1.5 line-clamp-2 min-w-0 flex-1 text-[12.75px] leading-[1.45] text-body/85">
        {data.shortDescription || "The short description appears here."}
      </p>

      {/* Row 4 — price footer */}
      <div className="mt-3 flex items-end justify-between gap-2.5 border-t border-[#c9d8f2]/50 pt-3">
        <span className="text-[13.5px] font-bold text-ink">{priceSummary}</span>
        <span aria-hidden="true" className="product-tile-arrow relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full">
          <ArrowRight className="size-3.5" strokeWidth={2.4} />
        </span>
      </div>

      {data.badge !== "none" && (
        <span className="absolute -top-2 left-4 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
          {PRODUCT_BADGE_LABELS[data.badge]}
        </span>
      )}
    </article>
  )
}

function PagePreview({
  data,
  image,
  gallery,
  priceSummary,
}: {
  data: ProductInput
  image: { url: string; alt: string } | null
  gallery: { url?: string; alt?: string; altText: string }[]
  priceSummary: string
}) {
  const specifications = data.specifications.filter((row) => row.label !== "")
  return (
    <div className="space-y-3 rounded-xl bg-white p-4 shadow-[0_1px_2px_rgba(17,26,58,0.05)]">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ab0]">
        {data.category} · {data.deployment}
      </p>
      <h3 className="text-[1.15rem] font-bold leading-tight tracking-[-0.02em] text-ink">{data.title || "Product name"}</h3>
      {data.subtitle && <p className="text-[13px] text-muted-foreground">{data.subtitle}</p>}

      <Artwork image={image} title={data.title} className="h-32 w-full rounded-xl bg-[#f6f8fd]" />

      {gallery.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {gallery.map((item, index) => (
            <li key={index} className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-[#e3e8f2] bg-[#f6f8fd]">
              <Image src={item.url!} alt={item.altText || ""} fill unoptimized sizes="56px" className="object-cover" />
            </li>
          ))}
        </ul>
      )}

      <p className="text-[12.75px] leading-relaxed text-body/85">{data.shortDescription || "The short description appears here."}</p>

      <div className="flex items-center justify-between rounded-lg bg-[#f6f8fd] px-3 py-2.5">
        <span className="text-[14px] font-bold text-ink">{priceSummary}</span>
        <span aria-hidden="true" className="rounded-full bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white">
          Add to bag
        </span>
      </div>

      {data.features.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8f9ab0]">Key features</p>
          <ul className="mt-1.5 space-y-1">
            {data.features.slice(0, 5).map((feature, index) => (
              <li key={index} className="flex gap-2 text-[12.5px] text-body/85">
                <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />
                {feature}
              </li>
            ))}
          </ul>
          {data.features.length > 5 && (
            <p className="mt-1 text-[11.5px] text-muted-foreground">+{data.features.length - 5} more on the page</p>
          )}
        </div>
      )}

      {specifications.length > 0 && (
        <dl className="divide-y divide-[#edf1f7] rounded-lg border border-[#edf1f7]">
          {specifications.slice(0, 5).map((row, index) => (
            <div key={index} className="grid grid-cols-[minmax(6rem,40%)_1fr] gap-2 px-3 py-1.5 text-[12px]">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="min-w-0 break-words font-medium text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
