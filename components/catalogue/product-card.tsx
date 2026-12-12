"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ShoppingBag } from "lucide-react"
import { ProductImage } from "@/components/media/product-image"
import { ProductPrice } from "@/components/catalogue/product-price"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { usePointerOrigin } from "@/hooks/use-pointer-origin"
import { cn } from "@/lib/utils"
import { productActionId, productCardId, track } from "@/lib/analytics/attributes"

/** Official SAP mark (92 × 45), used as the card's brand tag. */
const SAP_MARK = { src: "/images/partners/sap.svg", width: 92, height: 45 }

/**
 * Outer card classes; the outer element may be a Motion component owned by the
 * grid, so hover feedback here never uses `transform` (Motion owns it).
 *
 * This is the one product-card surface on the site. The homepage platforms
 * grid, the catalogue, the homepage explorer and the related rail all render
 * it, so they share one radius, one material, one typographic scale and one
 * hover behaviour.
 */
export const productCardClassName = "product-tile group relative flex h-full flex-col rounded-[1.25rem] p-4"

interface ProductCardBodyProps {
  product: CatalogueProduct
  onAdd?: (event: React.MouseEvent<HTMLButtonElement>, product: CatalogueProduct) => void
  imageSizes?: string
  /** Shows a running ordinal in the provenance row, e.g. on a curated grid. */
  index?: number
  /** Which facet the corner tag states. Default: the deployment model. */
  badge?: "deployment" | "category"
}

/**
 * Product card content, read top to bottom in four bands: provenance (the SAP
 * mark and a facet tag), one centred artwork stage, the name with its bag
 * action, and a footer rule carrying the published price and the view action.
 * Every band has a fixed position, so cards in a row align however long a
 * title or description happens to be.
 *
 * The whole card links to the product; the bag button sits above that link.
 * The outer wrapper must carry `data-product-card={product.id}` so the cart
 * flight can find `[data-product-image]` inside it.
 */
export function ProductCardBody({ product, onAdd, imageSizes = "160px", index, badge = "deployment" }: ProductCardBodyProps) {
  const href = `/products/${product.slug}`

  return (
    <>
      {/*
        The card's click target.
        
        A direct child rather than a stretched `::after` on the title, because
        `.product-tile > *` gives every direct child `z-index: 1` so the body
        sits above the hover fill. That makes each child its own stacking
        context, and an overlay nested inside the title can never rise above
        the description and footer that follow it — which left only the arrow
        and the bag button clickable.

        The z-index is set inline so it cannot be reordered by a utility
        layer: 2 puts it over the body rows (1) and under the bag button and
        arrow (10), which keep their own actions.

        Hidden from assistive technology and from the tab order: the title
        link below is the accessible route to the same page, so this adds a
        pointer target without adding a second announcement or tab stop.
      */}
      <Link
        href={href}
        aria-hidden="true"
        tabIndex={-1}
        {...track(productCardId("catalogue", product.slug), product.title, {
          event: "product_view",
          product: product.slug,
        })}
        style={{ position: "absolute", inset: 0, zIndex: 2 }}
        className="rounded-[1.25rem]"
      />

      {/* Row 1 — provenance: the SAP mark and one facet, on one baseline. */}
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {index !== undefined && (
            <span aria-hidden="true" className="product-tile-ordinal font-mono text-[11px] font-semibold tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
          )}
          <Image
            src={SAP_MARK.src}
            alt=""
            aria-hidden="true"
            width={SAP_MARK.width}
            height={SAP_MARK.height}
            unoptimized
            className="product-tile-mark h-[17px] w-auto shrink-0"
          />
        </span>
        <span className="product-tile-tag shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.1em]">
          {badge === "category" ? product.category : product.deployment}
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

      {/*
        Row 3 — name and the bag action.

        Lifted above the card overlay. The bag button's own `z-10` cannot
        escape this row, because `.product-tile > *` makes every direct child
        its own stacking context — so the row has to carry the lift, not the
        button.
      */}
      <div className="mt-3.5 flex items-start justify-between gap-2" style={{ zIndex: 3, pointerEvents: "none" }}>
        <h3 className="product-tile-title line-clamp-2 min-w-0 text-[15.5px] font-bold leading-snug tracking-[-0.02em]">
          <Link
            href={href}
            {...track(productCardId("catalogue", product.slug), product.title, {
              event: "product_view",
              product: product.slug,
            })}
            style={{ pointerEvents: "auto" }}
            className="outline-none focus-visible:underline"
          >
            {product.title}
          </Link>
        </h3>
        {onAdd && (
          <button
            type="button"
            onClick={(event) => onAdd(event, product)}
            {...track(productActionId(product.slug, "add-to-bag"), `Add ${product.title} to bag`, {
              event: "cart_add",
              product: product.slug,
            })}
            aria-label={`Add ${product.title} to bag`}
            title="Add to bag"
            style={{ pointerEvents: "auto" }}
            className="product-tile-bag relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full active:scale-95"
          >
            <ShoppingBag className="size-3.5" strokeWidth={2.2} />
          </button>
        )}
      </div>

      <p className="product-tile-copy mt-1.5 line-clamp-2 min-w-0 flex-1 text-[12.75px] leading-[1.45]">{product.shortDescription}</p>

      {/* Row 4 — price and action anchored to the card's foot, so a long
          description above can never knock a row of cards out of alignment. */}
      <div
        className="product-tile-foot mt-3 flex items-end justify-between gap-2.5 border-t pt-3"
        style={{ zIndex: 3, pointerEvents: "none" }}
      >
        <ProductPrice slug={product.slug} className="product-tile-price" />
        {/* A real link (not decoration): clickable, pointer cursor, press feedback.
            tabIndex -1 avoids a duplicate tab stop — the title link already covers it. */}
        <Link
          href={href}
          tabIndex={-1}
          {...track(productActionId(product.slug, "open-arrow"), `Open ${product.title}`, {
            event: "product_view",
            product: product.slug,
          })}
          aria-label={`View ${product.title}`}
          style={{ pointerEvents: "auto" }}
          className="product-tile-arrow relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full active:scale-90"
        >
          <ArrowRight className="size-3.5" strokeWidth={2.4} />
        </Link>
      </div>
    </>
  )
}

/**
 * Static (non-Motion) product card for grids, carousels and related
 * collections. It owns the pointer-origin hover fill: the gradient grows from
 * where the pointer entered, and from the card's centre on keyboard focus.
 */
export function ProductCard({
  product,
  onAdd,
  imageSizes,
  index,
  badge,
  className,
}: ProductCardBodyProps & { className?: string }) {
  const origin = usePointerOrigin<HTMLElement>()
  return (
    <article
      {...origin}
      data-product-card={product.id}
      className={cn(productCardClassName, className)}
    >
      <ProductCardBody product={product} onAdd={onAdd} imageSizes={imageSizes} index={index} badge={badge} />
    </article>
  )
}
