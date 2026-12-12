"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ProductPrice } from "@/components/catalogue/product-price"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { usePointerOrigin } from "@/hooks/use-pointer-origin"
import { cn } from "@/lib/utils"
import { productCardId, track } from "@/lib/analytics/attributes"

interface FeaturedProductCardProps {
  product: CatalogueProduct
  /** Short featured line for this product (curated in `FEATURED_SOLUTIONS`). */
  description: string
  image: string | null
  highlighted?: boolean
  className?: string
}

/**
 * Compact presentation of a catalogue product for the homepage featured showcase
 * only: centred artwork, product name, a two-line description and an arrow action.
 * The `/products` catalogue keeps its own `ProductCard`; nothing here changes it.
 */
export function FeaturedProductCard({ product, description, image, highlighted = false, className }: FeaturedProductCardProps) {
  const titleId = `featured-${product.slug}-title`
  const descriptionId = `featured-${product.slug}-description`
  // The same pointer-origin fill the catalogue tiles use.
  const origin = usePointerOrigin<HTMLAnchorElement>()

  return (
    <Link
      {...origin}
      href={`/products/${product.slug}`}
      {...track(productCardId("home.featured", product.slug), product.title, {
        event: "product_view",
        product: product.slug,
      })}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={cn(
        "featured-card group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] px-4 pb-4 pt-3 outline-none lg:px-3.5 lg:pb-3.5 2xl:px-4 2xl:pb-4",
        "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        highlighted ? "featured-card--highlight text-white" : "text-ink",
        className
      )}
    >
      <div className="featured-card-media relative h-[5.5rem] lg:h-[clamp(3.25rem,7svh,6rem)]">
        {image && (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1280px) 160px, (min-width: 768px) 22vw, 50vw"
            className="featured-card-art object-contain"
          />
        )}
      </div>

      <h3
        id={titleId}
        className={cn(
          "mt-2 text-[15.5px] font-bold leading-tight tracking-[-0.02em] 2xl:text-[16.5px]",
          // On hover every card adopts the highlighted card's white-on-blue text.
          !highlighted && "transition-colors duration-300 group-hover:text-white group-focus-visible:text-white"
        )}
      >
        {product.title}
      </h3>
      <p
        id={descriptionId}
        className={cn(
          "mt-1 line-clamp-2 min-w-0 flex-1 text-[12.75px] leading-[1.45] lg:text-[12.5px] 2xl:text-[13px]",
          highlighted ? "text-white/85" : "text-body/85 transition-colors duration-300 group-hover:text-white/85 group-focus-visible:text-white/85"
        )}
      >
        {description}
      </p>

      {/* Price and action share the card footer, so all four cards keep one baseline. */}
      <div className="mt-2 flex items-end justify-between gap-2.5 2xl:gap-3">
        <ProductPrice
          slug={product.slug}
          onDark={highlighted}
          className={cn(!highlighted && "transition-colors duration-300 group-hover:[&_*]:text-white group-focus-visible:[&_*]:text-white")}
        />
        <span aria-hidden="true" className="featured-card-arrow flex size-8 shrink-0 items-center justify-center rounded-full 2xl:size-9">
          <ArrowRight className="size-3.5 2xl:size-4" strokeWidth={2.4} />
        </span>
      </div>
    </Link>
  )
}
