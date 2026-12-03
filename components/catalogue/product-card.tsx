"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ShoppingBag } from "lucide-react"
import { ProductImage } from "@/components/media/product-image"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

/** Official SAP mark (92 × 45), used as the card's brand tag. */
const SAP_MARK = { src: "/images/partners/sap.svg", width: 92, height: 45 }

/**
 * Outer card classes; the outer element may be a Motion component owned by the
 * grid, so hover feedback here never uses `transform` (Motion owns it).
 */
export const productCardClassName =
  "product-tile group relative flex h-full flex-col rounded-[1.25rem] border border-[#c9d8f2]/60 bg-[linear-gradient(145deg,rgba(255,255,255,0.92),rgba(240,245,255,0.78))] p-4 shadow-[0_8px_30px_rgba(60,95,160,0.07),0_1px_2px_rgba(16,43,117,0.04),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[box-shadow,border-color,background-color] duration-500 hover:border-primary/35 hover:bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(240,245,255,0.92))] hover:shadow-[0_14px_40px_rgba(60,95,160,0.13),0_2px_4px_rgba(16,43,117,0.05),inset_0_1px_0_rgba(255,255,255,0.95)]"

interface ProductCardBodyProps {
  product: CatalogueProduct
  onAdd?: (event: React.MouseEvent<HTMLButtonElement>, product: CatalogueProduct) => void
  imageSizes?: string
}

/**
 * Compact product card content: SAP mark and deployment top-left, the product
 * render top-right, then name, a short description (≤ 3 lines) and the arrow action.
 * The whole card links to the product; the bag button sits above that link.
 *
 * The outer wrapper must carry `data-product-card={product.id}` so the cart
 * flight can find `[data-product-image]` inside it.
 */
export function ProductCardBody({ product, onAdd, imageSizes = "128px" }: ProductCardBodyProps) {
  const href = `/products/${product.slug}`

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2 pt-0.5">
          <Image
            src={SAP_MARK.src}
            alt=""
            aria-hidden="true"
            width={SAP_MARK.width}
            height={SAP_MARK.height}
            unoptimized
            className="h-[18px] w-auto self-start"
          />
          <span className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-primary/80">
            {product.deployment}
          </span>
        </div>
        <div data-product-image={product.id} className="product-tile-media relative -mr-1 -mt-1 h-[5rem] w-[7rem] shrink-0">
          <ProductImage
            slug={product.slug}
            src={product.image || product.visualUrl}
            title={product.title}
            category={product.category}
            sizes={imageSizes}
            containerClassName="absolute inset-0 h-full w-full"
            className="product-art-img drop-shadow-[0_10px_12px_rgba(16,43,117,0.22)]"
          />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <h3 className="line-clamp-2 min-w-0 text-[15.5px] font-bold leading-snug tracking-[-0.02em] text-ink">
          <Link
            href={href}
            className="outline-none after:absolute after:inset-0 after:rounded-[1.25rem] after:content-[''] focus-visible:underline"
          >
            {product.title}
          </Link>
        </h3>
        {onAdd && (
          <button
            type="button"
            onClick={(event) => onAdd(event, product)}
            aria-label={`Add ${product.title} to bag`}
            title="Add to bag"
            className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#edf3ff] text-primary ring-1 ring-primary/15 transition-[background-color,color,transform] duration-300 hover:bg-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95"
          >
            <ShoppingBag className="size-3.5" strokeWidth={2.2} />
          </button>
        )}
      </div>

      <div className="mt-1 flex flex-1 items-center gap-2.5">
        <p className="line-clamp-3 min-w-0 flex-1 text-[12.75px] leading-[1.45] text-body/85">{product.shortDescription}</p>
        {/* A real link (not decoration): clickable, pointer cursor, press feedback.
            tabIndex -1 avoids a duplicate tab stop — the title link already covers it. */}
        <Link
          href={href}
          tabIndex={-1}
          aria-label={`View ${product.title}`}
          className="product-tile-arrow relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full active:scale-90"
        >
          <ArrowRight className="size-3.5" strokeWidth={2.4} />
        </Link>
      </div>
    </>
  )
}

/** Static (non-Motion) product card for carousels and related collections. */
export function ProductCard({ product, onAdd, imageSizes, className }: ProductCardBodyProps & { className?: string }) {
  return (
    <article data-product-card={product.id} className={cn(productCardClassName, className)}>
      <ProductCardBody product={product} onAdd={onAdd} imageSizes={imageSizes} />
    </article>
  )
}
