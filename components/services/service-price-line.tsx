"use client"

import { useCurrency } from "@/components/providers/currency-provider"
import { servicePriceDisplay } from "@/lib/pricing/format"
import type { ServiceChapter } from "@/content/services"
import { cn } from "@/lib/utils"

/**
 * Commercial line for a service.
 *
 * A client component because it follows the visitor's display currency, while
 * the chapters around it stay server-rendered. The company publishes no fixed
 * service fee, so unless an administrator has verified and enabled one this
 * reads as an invitation to enquire rather than as a number.
 */
export function ServicePriceLine({ service, dark = false }: { service: ServiceChapter; dark?: boolean }) {
  const display = servicePriceDisplay(service.pricing)
  const { price } = useCurrency()

  return (
    <div className={cn("mt-6 rounded-2xl px-4 py-3", dark ? "bg-white/10" : "bg-brand-mist/80")}>
      {display.hasAmount ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            {display.prefix && <span className={cn("text-[12px] font-semibold", dark ? "text-white/70" : "text-body/70")}>{display.prefix}</span>}
            <span className={cn("text-[1.375rem] font-bold tracking-[-0.03em] tabular-nums", dark ? "text-white" : "text-ink")}>
              {price(display.amountInBase)?.text}
            </span>
            {display.period && <span className={cn("text-[12px] font-medium", dark ? "text-white/70" : "text-body/70")}>{display.period}</span>}
          </p>
          {display.taxAmountInBase !== null && (
            <p className={cn("mt-0.5 text-[11.5px]", dark ? "text-white/65" : "text-body/70")}>
              {display.taxOverride ??
                `${display.taxInclusive ? "Price incl." : "Plus"} GST (${display.taxRatePercent}%) ${price(display.taxAmountInBase)?.text}`}
            </p>
          )}
        </>
      ) : (
        <p className={cn("text-[14px] font-bold", dark ? "text-white" : "text-ink")}>{display.callToAction}</p>
      )}
      <p className={cn("mt-1 text-[12px] leading-relaxed", dark ? "text-white/70" : "text-body/80")}>
        {service.pricing?.pricingDescription ||
          "Scoped to your landscape — tell us the systems you run and we will confirm the commercials."}
      </p>
    </div>
  )
}
