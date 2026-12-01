"use client"

import * as React from "react"
import Image, { ImageProps } from "next/image"
import { cn } from "@/lib/utils"

export interface SiteImageProps extends Omit<ImageProps, "alt"> {
  alt?: string
  aspectRatio?: "16/10" | "16/9" | "4/3" | "1/1" | "3/1" | "auto"
  isDecorative?: boolean
  fallbackContent?: React.ReactNode
  containerClassName?: string
}

const ASPECT_RATIO_CLASSES = {
  "16/10": "aspect-[16/10]",
  "16/9": "aspect-[16/9]",
  "4/3": "aspect-[4/3]",
  "1/1": "aspect-square",
  "3/1": "aspect-[3/1]",
  auto: "",
}

/**
 * Enterprise site image component with strict accessibility, aspect ratio preservation,
 * and graceful fallback handling.
 */
export function SiteImage({
  src,
  alt = "",
  aspectRatio = "auto",
  isDecorative = false,
  fallbackContent,
  className,
  containerClassName,
  sizes,
  fill,
  ...props
}: SiteImageProps) {
  const [hasError, setHasError] = React.useState(false)

  // Empty alt text and aria-hidden for purely decorative imagery
  const effectiveAlt = isDecorative ? "" : alt
  const effectiveAriaHidden = isDecorative ? true : undefined

  if (hasError && fallbackContent) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center overflow-hidden bg-surface-soft",
          aspectRatio !== "auto" && ASPECT_RATIO_CLASSES[aspectRatio],
          containerClassName
        )}
        aria-hidden={effectiveAriaHidden}
      >
        {fallbackContent}
      </div>
    )
  }

  // If fill mode is used, wrap in an aspect-ratio container
  if (fill) {
    return (
      <div
        className={cn(
          "relative w-full overflow-hidden",
          aspectRatio !== "auto" && ASPECT_RATIO_CLASSES[aspectRatio],
          containerClassName
        )}
      >
        <Image
          src={src}
          alt={effectiveAlt}
          aria-hidden={effectiveAriaHidden}
          fill
          sizes={sizes || "(max-width: 768px) 100vw, 50vw"}
          onError={() => setHasError(true)}
          className={cn("object-cover", className)}
          {...props}
        />
      </div>
    )
  }

  return (
    <Image
      src={src}
      alt={effectiveAlt}
      aria-hidden={effectiveAriaHidden}
      sizes={sizes}
      onError={() => setHasError(true)}
      className={className}
      {...props}
    />
  )
}
