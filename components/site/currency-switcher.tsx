"use client"

import * as React from "react"
import { Check, ChevronDown, Info } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useOptionalCurrency } from "@/components/providers/currency-provider"
import { cn } from "@/lib/utils"

/**
 * Display-currency picker.
 *
 * Always visible — stating the invoicing currency is useful in itself on a site
 * that sells internationally, and a control that vanishes reads as a missing
 * feature rather than a deliberate one.
 *
 * A currency that exists but has no published rate is listed as unavailable
 * rather than hidden, so a visitor looking for dollars learns why they are not
 * on offer instead of wondering. Nothing is ever converted at a rate the site
 * has not been given.
 */
export function CurrencySwitcher({ className }: { className?: string }) {
  const context = useOptionalCurrency()
  // The global 404 renders the header outside the provider; a currency picker
  // on a page with no prices has nothing to do.
  if (!context) return null
  const { currency, base, setCurrency, selectable, unavailable, isStale, effectiveAt } = context

  const effectiveDate = effectiveAt ? new Date(effectiveAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Display currency: ${currency.name}`}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-full border border-border/70 bg-white/70 px-2.5 text-[12.5px] font-semibold text-ink outline-none transition-colors hover:border-primary/40 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary",
          className
        )}
      >
        <span aria-hidden="true">{currency.symbol}</span>
        {currency.code}
        <ChevronDown aria-hidden="true" className="size-3 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-[17.5rem] rounded-2xl border border-white/80 bg-white/95 p-1.5 backdrop-blur-xl">
        <p className="px-2.5 pb-1.5 pt-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-body/55">Display currency</p>

        {selectable.map((entry) => (
          <DropdownMenuItem
            key={entry.code}
            onClick={() => setCurrency(entry.code)}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-[13px]"
          >
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="w-4 text-center font-semibold text-body/70">
                {entry.symbol}
              </span>
              <span className="font-semibold text-ink">{entry.code}</span>
              <span className="text-[11.5px] text-body/65">{entry.name}</span>
            </span>
            {currency.code === entry.code && <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" />}
          </DropdownMenuItem>
        ))}

        {unavailable.length > 0 && (
          <div className="mt-1 border-t border-ink/8 pt-1.5">
            {unavailable.map((entry) => (
              <p key={entry.code} className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-[13px] text-body/45">
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="w-4 text-center font-semibold">
                    &nbsp;
                  </span>
                  <span className="font-semibold">{entry.code}</span>
                  <span className="text-[11.5px]">{entry.name}</span>
                </span>
                <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wide">Unavailable</span>
              </p>
            ))}
          </div>
        )}

        <p className="border-t border-ink/8 px-2.5 pb-1 pt-2 text-[11px] leading-relaxed text-body/65">
          {unavailable.length > 0 && selectable.length === 1 ? (
            <>
              Conversion is temporarily unavailable. Prices are quoted and invoiced in {base.name.toLowerCase()}s, which remain the authoritative amounts.
            </>
          ) : (
            <>
              Prices are quoted and invoiced in {base.name.toLowerCase()}s. Other currencies are an indicative conversion
              {effectiveDate ? `, at the rate recorded on ${effectiveDate}` : ""}.
            </>
          )}
        </p>

        {isStale && effectiveDate && (
          <p className="flex items-start gap-1.5 px-2.5 pb-1.5 text-[11px] leading-relaxed text-[#9a5b00]">
            <Info aria-hidden="true" className="mt-px size-3 shrink-0" />
            That rate has not been updated recently.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
