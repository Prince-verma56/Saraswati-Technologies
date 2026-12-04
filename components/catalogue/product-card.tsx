"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ShoppingBag } from "lucide-react"
import { ProductImage } from "@/components/media/product-image"
import { ProductPrice } from "@/components/catalogue/product-price"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { cn } from "@/lib/utils"

/** Official SAP mark (92 × 45), used as the card's brand tag. */
const SAP_MARK = { src: "/images/partners/sap.svg", width: 92, height: 45 }

/**
 * Outer card classes; the outer element may be a Motion component owned by the
 * grid, so hover feedback here never uses `transform` (Motion owns it).
 */
export const productCardClassName = "product-tile group relative flex h-full flex-col rounded-[1.25rem] p-4"

interface ProductCardBodyProps {
  product: CatalogueProduct
  onAdd?: (event: React.MouseEvent<HTMLButtonElement>, product: CatalogueProduct) => void
  imageSizes?: string
}

/**
 * Product card content, read top to bottom in four bands: provenance (the SAP
 * mark and the deployment), one centred artwork stage, the name with its bag
 * action, and a footer rule carrying the published price and the view action.
 * Every band has a fixed position, so cards in a row align however long a
 * title or description happens to be.
 *
 * The whole card links to the product; the bag button sits above that link.
 * The outer wrapper must carry `data-product-card={product.id}` so the cart
 * flight can find `[data-product-image]` inside it.
 */
export function ProductCardBody({ product, onAdd, imageSizes = "160px" }: ProductCardBodyProps) {
  const href = `/products/${product.slug}`

  return (
    <>
      {/* Row 1 — provenance: the SAP mark and the deployment, on one baseline. */}
      <div className="flex items-center justify-between gap-2">
        <Image
          src={SAP_MARK.src}
          alt=""
          aria-hidden="true"
          width={SAP_MARK.width}
          height={SAP_MARK.height}
          unoptimized
          className="h-[17px] w-auto shrink-0"
        />
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#e7effd] px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.1em] text-[#2b4b96] ring-1 ring-inset ring-[#c7d9f6]">
          {product.deployment}
        </span>
      </div>

      {/* Row 2 — one centred media band, the same proportion on every card. */}
      <div data-product-image={product.id} className="product-tile-media relative mx-auto mt-3 h-[6.25rem] w-full max-w-[11rem]">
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

      {/* Row 3 — name and the bag action. */}
      <div className="mt-3.5 flex items-start justify-between gap-2">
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

      <p className="mt-1.5 line-clamp-2 min-w-0 flex-1 text-[12.75px] leading-[1.45] text-body/85">{product.shortDescription}</p>

      {/* Row 4 — price and action anchored to the card's foot, so a long
          description above can never knock a row of cards out of alignment. */}
      <div className="mt-3 flex items-end justify-between gap-2.5 border-t border-[#c9d8f2]/50 pt-3">
        <ProductPrice slug={product.slug} />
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
