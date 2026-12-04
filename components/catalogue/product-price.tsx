"use client"

import { productPriceDisplay } from "@/lib/pricing/format"
import type { ProductPricing } from "@/lib/pricing/types"
import { useProductPricing } from "@/components/providers/pricing-provider"
import { cn } from "@/lib/utils"

type Size = "sm" | "md" | "lg"

const AMOUNT: Record<Size, string> = {
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-[1.875rem] sm:text-[2.125rem]",
}

/**
 * The one place a price is rendered on the public site.
 *
 * It never invents a billing period: a period appears only when the stored
 * record carries one, and a product with no published figure shows the quote
 * wording instead of an empty slot, so cards keep an even baseline.
 */
export function ProductPrice({
  slug,
  pricing,
  size = "sm",
  showLabel = false,
  showTax = false,
  className,
  onDark = false,
}: {
  slug: string
  /** Pass a record directly where there is no provider (previews, tests). */
  pricing?: ProductPricing
  size?: Size
  showLabel?: boolean
  showTax?: boolean
  className?: string
  onDark?: boolean
}) {
  const fromContext = useProductPricing(slug)
  const display = productPriceDisplay(pricing ?? fromContext)

  if (!display.hasAmount) {
    return (
      <p className={cn("font-semibold", AMOUNT[size === "lg" ? "md" : size], onDark ? "text-white/85" : "text-body/75", className)}>
        {display.callToAction}
      </p>
    )
  }

  return (
    <div className={cn("min-w-0", className)}>
      {showLabel && display.label && (
        <span className={cn("block text-[10.5px] font-semibold uppercase tracking-[0.12em]", onDark ? "text-white/60" : "text-body/60")}>{display.label}</span>
      )}
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        {display.prefix && (
          <span className={cn("text-[11.5px] font-semibold", onDark ? "text-white/70" : "text-body/70")}>{display.prefix}</span>
        )}
        <span className={cn("font-bold tracking-[-0.03em] tabular-nums", AMOUNT[size], onDark ? "text-white" : "text-ink")}>{display.amount}</span>
        {display.period && (
          <span className={cn("text-[11.5px] font-medium", onDark ? "text-white/70" : "text-body/70")}>{display.period}</span>
        )}
      </p>
      {showTax && display.tax && <p className={cn("mt-0.5 text-[11.5px]", onDark ? "text-white/65" : "text-body/70")}>{display.tax}</p>}
    </div>
  )
}
