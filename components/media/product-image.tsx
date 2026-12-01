"use client"

import * as React from "react"
import Image from "next/image"
import { getProductImage } from "@/data/catalogue/product-images"
import { cn } from "@/lib/utils"

export interface ProductImageProps {
  slug: string
  src?: string | null
  title: string
  category?: string
  className?: string
  containerClassName?: string
  sizes?: string
  preload?: boolean
}

/**
 * Standardized product media slot.
 * Resolves reviewed artwork by canonical slug across all product surfaces.
 * Reserves the existing media geometry, with a neutral fallback for missing assets.
 */
export function ProductImage({
  slug,
  src,
  title,
  className,
  containerClassName,
  sizes = "96px",
  preload = false,
}: ProductImageProps) {
  const imageSrc = getProductImage(slug) ?? src
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)

  if (!imageSrc || failedSrc === imageSrc) {
    return (
      <div
        data-product-slug={slug}
        className={cn(
          "relative w-24 h-18 rounded-xl bg-surface-soft/60 border border-border/50 transition-colors",
          containerClassName
        )}
        aria-hidden="true"
      />
    )
  }

  return (
    <div
      data-product-slug={slug}
      className={cn(
        "relative w-24 h-18 flex items-center justify-center",
        containerClassName
      )}
    >
      <Image
        src={imageSrc}
        alt={`${title} product illustration`}
        fill
        preload={preload}
        sizes={sizes}
        onError={() => setFailedSrc(imageSrc)}
        className={cn("object-contain", className)}
      />
    </div>
  )
}
