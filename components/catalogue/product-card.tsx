"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, Plus } from "lucide-react"
import { ProductImage } from "@/components/media/product-image"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

/** Outer card classes; the outer element may be a Motion component owned by the grid. */
export const productCardClassName =
  "group relative flex h-full flex-col rounded-[1.75rem] border border-[#d5e0f6] bg-[linear-gradient(180deg,#e9effd_0%,#f1f5fe_100%)] p-4 transition-[box-shadow,border-color] duration-500 hover:border-primary/35 hover:shadow-float sm:p-5"

interface ProductCardBodyProps {
  product: CatalogueProduct
  onAdd?: (event: React.MouseEvent<HTMLButtonElement>, product: CatalogueProduct) => void
  /** Optional position number shown top-left ("01"). */
  index?: number
  imageSizes?: string
}

/**
 * Product media card content. The outer wrapper must carry
 * `data-product-card={product.id}` so the cart flight can find
 * `[data-product-image]` inside it.
 */
export function ProductCardBody({
  product,
  onAdd,
  index,
  imageSizes = "(max-width: 640px) 70vw, (max-width: 1280px) 30vw, 260px",
}: ProductCardBodyProps) {
  const href = `/products/${product.slug}`

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="truncate font-mono text-[11px] font-semibold tracking-wide text-muted-foreground">
          {index !== undefined ? String(index + 1).padStart(2, "0") : product.category}
        </span>
        <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-deep-blue shadow-[0_1px_2px_rgba(16,43,117,0.08)]">
          {product.deployment}
        </span>
      </div>

      <div data-product-image={product.id} className="product-stage relative mx-auto mt-3 aspect-[1/0.9] w-full">
        <span aria-hidden="true" className="product-arch" />
        <span aria-hidden="true" className="product-floor" />
        <ProductImage
          slug={product.slug}
          src={product.image || product.visualUrl}
          title={product.title}
          category={product.category}
          sizes={imageSizes}
          containerClassName="absolute inset-0 h-full w-full"
          className="product-art-img p-[13%] drop-shadow-[0_18px_18px_rgba(16,43,117,0.2)]"
        />
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        {index !== undefined && (
          <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.13em] text-primary">{product.category}</p>
        )}
        <h3 className="mt-1 line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.02em] text-ink">
          <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-[1.75rem] after:content-[''] focus-visible:underline">
            {product.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-body/90">{product.shortDescription}</p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          {onAdd ? (
            <button
              type="button"
              onClick={(event) => onAdd(event, product)}
              aria-label={`Add ${product.title} to bag`}
              className="relative z-10 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-ink shadow-[0_1px_2px_rgba(16,43,117,0.08)] transition-[background-color,color,transform] duration-300 hover:bg-primary hover:text-white active:scale-95"
            >
              <Plus className="size-3.5" strokeWidth={2.5} />
              Add to bag
            </button>
          ) : (
            <span className="text-[12.5px] font-semibold text-muted-foreground">View details</span>
          )}
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-[background-color,transform] duration-500 group-hover:rotate-45 group-hover:bg-primary"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </>
  )
}

/** Static (non-Motion) product card for carousels and related collections. */
export function ProductCard({ product, onAdd, index, className }: ProductCardBodyProps & { className?: string }) {
  return (
    <article data-product-card={product.id} className={cn(productCardClassName, className)}>
      <ProductCardBody product={product} onAdd={onAdd} index={index} />
    </article>
  )
}
