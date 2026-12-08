"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { ClientLogo, Rating, ReviewAttribution } from "@/components/reviews/review-card"
import type { VerifiedTestimonial } from "@/data/mock/homepage-data"
import { cn } from "@/lib/utils"

/**
 * One published review, compact.
 *
 * The card shows the opening of the client's own words, clamped to four lines,
 * and reveals the rest in place. Nothing is rewritten or summarised: the
 * excerpt is the beginning of the quote as submitted, so shortening the card
 * never changes what a client is recorded as having said. Where the whole
 * review already fits, no control appears.
 *
 * Heights are equal across the row — the quote flexes, the attribution is
 * pinned to the foot — so the carousel never shows a ragged baseline.
 */
export function TestimonialCard({ item, className }: { item: VerifiedTestimonial; className?: string }) {
  const [expanded, setExpanded] = React.useState(false)
  const [clamped, setClamped] = React.useState(false)
  const quoteRef = React.useRef<HTMLQuoteElement>(null)
  const bodyId = React.useId()

  // Whether there is more to read is a question about the rendered text, not
  // about the data: it depends on the card's width at this viewport.
  React.useEffect(() => {
    const element = quoteRef.current
    if (!element) return
    const measure = () => setClamped(element.scrollHeight - element.clientHeight > 2)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const hasMore = clamped || expanded

  return (
    <figure className={cn("surface-card flex h-full flex-col rounded-[1.375rem] p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <span aria-hidden="true" className="block font-serif text-[2.75rem] leading-[0.55] text-primary/25">
          &ldquo;
        </span>
        <Rating value={item.rating} />
      </div>

      <blockquote
        ref={quoteRef}
        id={bodyId}
        className={cn(
          "mt-3 flex-1 space-y-2 text-[13.75px] leading-[1.6] text-ink/90 transition-[max-height] duration-500 ease-[var(--ease-out-expo)] motion-reduce:transition-none sm:text-[14.25px]",
          // Collapsed, the text fades out rather than being clamped: a clamp
          // appends its own ellipsis after the sentence's full stop, which
          // reads as a typo in someone else's words.
          expanded ? "max-h-[32rem] overflow-y-auto" : "max-h-[5.75rem] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_60%,transparent_100%)]"
        )}
      >
        {item.quote.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </blockquote>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={bodyId}
          className="mt-2 inline-flex w-fit items-center gap-1 rounded text-[12px] font-semibold text-primary transition-colors hover:text-deep-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {expanded ? "Show less" : "Read full review"}
          <ChevronDown aria-hidden="true" className={cn("size-3 transition-transform duration-300 motion-reduce:transition-none", expanded && "rotate-180")} />
          <span className="sr-only"> from {item.name ?? item.company}</span>
        </button>
      )}

      <figcaption className="mt-4 flex items-center gap-3 border-t border-border/70 pt-4">
        <ClientLogo logo={item.logo} className="h-8 w-[6.25rem]" />
        <ReviewAttribution item={item} />
      </figcaption>
    </figure>
  )
}
