import Image from "next/image"
import Link from "next/link"
import { ImageIcon, Star } from "lucide-react"
import { ProductActions, type ProductActionPermissions } from "./product-actions"
import { Badge, StatusBadge } from "@/components/admin/ui/primitives"
import { formatRelative } from "@/lib/admin/format"
import { FULFILMENT_STATUS_LABELS, PRODUCT_BADGE_LABELS } from "@/lib/admin/validation/product"
import { formatRupees } from "@/lib/pricing/format"
import type { ProductListItem, ResolvedProductImage } from "@/lib/server/services/product-service"
import { cn } from "@/lib/utils"

/**
 * Visual product management.
 *
 * Every card carries the product's real artwork, so the catalogue is scanned
 * the way a visitor sees it rather than as rows of text — but the artwork is
 * deliberately kept to a fixed 160px band. The illustrations are tall and
 * saturated, and at a larger size they drown the information an administrator
 * is actually here to read.
 *
 * The body is a flex column with the price row pushed to the foot, so a long
 * product name cannot knock prices out of alignment across a row.
 */
export function ProductGrid({
  items,
  images,
  ...permissions
}: {
  items: ProductListItem[]
  images: Record<string, ResolvedProductImage>
} & ProductActionPermissions) {
  const now = new Date()
  return (
    <ul className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {items.map((item) => {
        const image = item.primaryImage ? images[item.primaryImage] : undefined
        const href = permissions.canEdit ? `/admin/products/${item.id}` : `/products/${item.slug}`
        return (
          <li
            key={item.id}
            className={cn(
              "group relative flex flex-col overflow-hidden rounded-xl border border-[#e4e9f2] bg-white",
              "shadow-[0_1px_2px_rgba(17,26,58,0.04)] transition-[border-color,box-shadow] duration-200",
              "hover:border-primary/35 hover:shadow-[0_8px_22px_-14px_rgba(16,43,117,0.28)]",
              "focus-within:border-primary/45 focus-within:shadow-[0_8px_22px_-14px_rgba(16,43,117,0.3)]",
              "motion-reduce:transition-none",
              item.status === "archived" && "opacity-70"
            )}
          >
            {/* Artwork: fixed height, contained, padded. Never cropped or stretched. */}
            <div className="relative h-40 shrink-0 border-b border-[#eef1f7] bg-[#f7f9fd]">
              {image ? (
                <Image
                  src={image.url}
                  alt={image.alt || item.title}
                  fill
                  unoptimized={image.unoptimized}
                  sizes="(min-width: 1536px) 20vw, (min-width: 1024px) 28vw, (min-width: 640px) 45vw, 92vw"
                  className="object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              ) : (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[#b4bfd4]">
                  <ImageIcon aria-hidden="true" className="size-6" />
                  <span className="text-[11px] font-medium">No image yet</span>
                </span>
              )}

              <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={item.status} />
                  {item.badge !== "none" && <Badge tone="violet">{PRODUCT_BADGE_LABELS[item.badge]}</Badge>}
                </span>
                {item.featured && (
                  <span
                    className="flex shrink-0 items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-[#9a5b00] shadow-sm ring-1 ring-inset ring-[#fbe3b6]"
                    title="Featured on the website"
                  >
                    <Star aria-hidden="true" className="size-3 fill-current" />
                    Featured
                  </span>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col p-3.5">
              <div className="flex items-start justify-between gap-1.5">
                <h3 className="min-w-0 text-[14px] font-semibold leading-snug tracking-[-0.01em] text-ink">
                  <Link
                    href={href}
                    className="line-clamp-2 rounded transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {/* Stretched link: the whole card opens the product. */}
                    <span className="absolute inset-0" aria-hidden="true" />
                    {item.title}
                  </Link>
                </h3>
                {/* Above the card-wide link so the menu stays clickable. */}
                <div className="relative z-10 -mr-1 -mt-1 shrink-0">
                  <ProductActions id={item.id} slug={item.slug} title={item.title} status={item.status} permissions={permissions} />
                </div>
              </div>

              <p className="mt-1 truncate text-[12px] text-muted-foreground">
                {item.category} · {item.deployment}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#9aa4b8]">{item.sku ?? `/products/${item.slug}`}</p>

              {/* Pushed to the foot so prices line up across the row. */}
              <div className="mt-3 flex items-end justify-between gap-2 border-t border-[#f0f3f8] pt-2.5">
                <div className="min-w-0">
                  {item.priceAmount === null ? (
                    <span className="text-[13px] font-medium text-muted-foreground">On quote</span>
                  ) : (
                    <span className="block truncate text-[14.5px] font-bold tabular-nums text-ink">
                      {item.pricingMode === "from" && (
                        <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">From</span>
                      )}
                      {formatRupees(item.priceAmount)}
                      {item.billingPeriod && <span className="ml-1 text-[11px] font-normal text-muted-foreground">{item.billingPeriod}</span>}
                    </span>
                  )}
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{FULFILMENT_STATUS_LABELS[item.fulfilmentStatus]}</p>
                </div>
                <p className="shrink-0 whitespace-nowrap text-right text-[10.5px] text-[#9aa4b8]">{formatRelative(item.updatedAt, now)}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
