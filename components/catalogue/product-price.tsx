"use client"

import { useCurrency } from "@/components/providers/currency-provider"
import { useProductPricing } from "@/components/providers/pricing-provider"
import { productPriceDisplay } from "@/lib/pricing/format"
import type { ProductPricing } from "@/lib/pricing/types"
import { cn } from "@/lib/utils"

type Size = "sm" | "md" | "lg"

const AMOUNT: Record<Size, string> = {
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-[1.875rem] sm:text-[2.125rem]",
}

/**
 * The one place a product price is rendered.
 *
 * It holds no conversion logic of its own: the pricing record supplies a
 * canonical rupee amount and the currency context turns that into the string
 * for whichever currency the visitor has chosen. A product with no published
 * figure shows the quote wording instead, so cards keep an even baseline.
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
  const { price, base } = useCurrency()

  if (!display.hasAmount) {
    return (
      <p className={cn("font-semibold", AMOUNT[size === "lg" ? "md" : size], onDark ? "text-white/85" : "text-body/75", className)}>
        {display.callToAction}
      </p>
    )
  }

  const amount = price(display.amountInBase)
  const tax = display.taxAmountInBase === null ? null : price(display.taxAmountInBase)

  return (
    <div className={cn("min-w-0", className)}>
      {showLabel && display.label && (
        <span className={cn("block text-[10.5px] font-semibold uppercase tracking-[0.12em]", onDark ? "text-white/60" : "text-body/60")}>{display.label}</span>
      )}
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        {display.prefix && (
          <span className={cn("text-[11.5px] font-semibold", onDark ? "text-white/70" : "text-body/70")}>{display.prefix}</span>
        )}
        <span className={cn("font-bold tracking-[-0.03em] tabular-nums", AMOUNT[size], onDark ? "text-white" : "text-ink")}>{amount?.text}</span>
        {display.period && (
          <span className={cn("text-[11.5px] font-medium", onDark ? "text-white/70" : "text-body/70")}>{display.period}</span>
        )}
      </p>
      {amount?.isConverted && <span className="sr-only"> indicative conversion; invoiced in {base.name}</span>}
      {showTax && tax && (
        <p className={cn("mt-0.5 text-[11.5px]", onDark ? "text-white/65" : "text-body/70")}>
          {display.taxOverride ??
            `${display.taxInclusive ? "Price incl." : "Plus"} GST (${display.taxRatePercent}%) ${tax.text}`}
        </p>
      )}
    </div>
  )
}
