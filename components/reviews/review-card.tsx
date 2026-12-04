import * as React from "react"
import Image from "next/image"
import { Star } from "lucide-react"
import type { VerifiedTestimonial } from "@/data/mock/homepage-data"
import { cn } from "@/lib/utils"

/** The published star rating, announced once rather than five times. */
export function Rating({ value, className }: { value: number; className?: string }) {
  return (
    <p className={cn("flex items-center gap-0.5", className)} aria-label={`Rated ${value} out of 5`}>
      {Array.from({ length: value }, (_, index) => (
        <Star key={index} aria-hidden="true" className="size-3.5 fill-[#f5a623] text-[#f5a623]" />
      ))}
    </p>
  )
}

/**
 * The client's own logo, scaled to one optical height.
 *
 * The published marks range from a 243×81 wordmark to a 208×161 stacked lockup,
 * so a single `height` would make the wide ones tower over the tall ones. Each
 * is given a max height and a max width instead and allowed to letterbox inside
 * a fixed box, which keeps every mark at a comparable visual weight.
 */
export function ClientLogo({ logo, className }: { logo: VerifiedTestimonial["logo"]; className?: string }) {
  return (
    <span className={cn("flex h-10 w-[7.5rem] shrink-0 items-center justify-start", className)}>
      <Image
        src={logo.src}
        alt={logo.alt}
        width={logo.width}
        height={logo.height}
        className="max-h-full w-auto max-w-full object-contain"
      />
    </span>
  )
}

/** Attribution exactly as published: company only, where no person is named. */
export function ReviewAttribution({ item, className }: { item: VerifiedTestimonial; className?: string }) {
  return (
    <span className={cn("min-w-0", className)}>
      <span className="block text-[13.5px] font-bold text-ink">{item.name ?? item.company}</span>
      <span className="block text-[12px] text-body/75">
        {item.name ? [item.role, item.company].filter(Boolean).join(", ") : item.location}
      </span>
      {item.name && item.location && <span className="block text-[11.5px] text-body/60">{item.location}</span>}
    </span>
  )
}

/**
 * One published review. The quote is rendered paragraph by paragraph, exactly
 * as the client wrote it, and the client's own logo stands in place of the
 * initials avatar this card used to show.
 */
export function ReviewCard({ item, className }: { item: VerifiedTestimonial; className?: string }) {
  return (
    <figure className={cn("surface-card flex h-full flex-col rounded-[1.5rem] p-6 sm:p-7", className)}>
      <Rating value={item.rating} />

      <blockquote className="mt-4 flex-1 space-y-3 text-[14.5px] leading-[1.65] text-body">
        {item.quote.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </blockquote>

      <figcaption className="mt-6 flex items-center gap-4 border-t border-ink/8 pt-5">
        <ClientLogo logo={item.logo} />
        <ReviewAttribution item={item} />
      </figcaption>
    </figure>
  )
}
