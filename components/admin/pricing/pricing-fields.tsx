"use client"

import * as React from "react"
import type { FieldErrors } from "@/lib/admin/action-result"
import { formatRupees, productPriceDisplay, taxLineFor } from "@/lib/pricing/format"
import { EMPTY_CONFIGURATION } from "@/lib/pricing/configuration"
import { EMPTY_SUBSCRIPTION } from "@/lib/pricing/subscription"
import { PRICING_MODES, PRICING_MODE_HELP, PRICING_MODE_LABELS, type PricingMode } from "@/lib/pricing/types"
import { SelectField, SwitchField, TextField } from "../ui/fields"

/** The commercial fields shared by the product editor and the service editor. */
export interface CommercialValues {
  pricingMode: PricingMode
  priceAmount: number | null
  priceLabel: string
  billingPeriod: string
  taxDisplayText: string
  taxRatePercent: number | null
  taxInclusive: boolean
  showPrice: boolean
}

const PERIOD_SUGGESTIONS = ["1 month", "3 months", "6 months", "12 months"]

export function amountFromInput(value: string): number | null {
  const digits = value.replace(/[^\d]/g, "")
  if (digits === "") return null
  const parsed = Number.parseInt(digits, 10)
  return Number.isFinite(parsed) ? parsed : null
}

export function CommercialFields<T extends CommercialValues>({
  values,
  onChange,
  fieldErrors,
  amountHint,
  periodHint,
}: {
  values: T
  onChange: (patch: Partial<CommercialValues>) => void
  fieldErrors: FieldErrors
  amountHint?: React.ReactNode
  periodHint?: React.ReactNode
}) {
  const priced = values.pricingMode === "fixed" || values.pricingMode === "from"
  const periodListId = React.useId()

  return (
    <div className="grid gap-5">
      <SelectField
        label="Pricing mode"
        value={values.pricingMode}
        onValueChange={(value) => onChange({ pricingMode: value as PricingMode })}
        options={PRICING_MODES.map((mode) => ({ value: mode, label: PRICING_MODE_LABELS[mode] }))}
        hint={PRICING_MODE_HELP[values.pricingMode]}
        error={fieldErrors.pricingMode?.[0]}
      />

      {priced && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Amount (₹)"
              inputMode="numeric"
              value={values.priceAmount === null ? "" : String(values.priceAmount)}
              onValueChange={(value) => onChange({ priceAmount: amountFromInput(value) })}
              error={fieldErrors.priceAmount?.[0]}
              hint={amountHint ?? "Whole rupees, exactly as the business publishes the figure."}
            />
            <TextField
              label="Price label"
              value={values.priceLabel}
              onValueChange={(priceLabel) => onChange({ priceLabel })}
              maxLength={60}
              error={fieldErrors.priceLabel?.[0]}
              hint="Caption above the amount, e.g. “Listed price”."
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <TextField
                label="Billing period"
                value={values.billingPeriod}
                onValueChange={(billingPeriod) => onChange({ billingPeriod })}
                maxLength={60}
                list={periodListId}
                error={fieldErrors.billingPeriod?.[0]}
                hint={periodHint ?? "Leave empty unless the business states a duration. An empty field means the amount is shown with no period."}
              />
              <datalist id={periodListId}>
                {PERIOD_SUGGESTIONS.map((period) => (
                  <option key={period} value={period} />
                ))}
              </datalist>
            </div>
            <TextField
              label="GST rate (%)"
              inputMode="numeric"
              value={values.taxRatePercent === null ? "" : String(values.taxRatePercent)}
              onValueChange={(value) => {
                const digits = value.replace(/[^\d]/g, "")
                onChange({ taxRatePercent: digits === "" ? null : Math.min(100, Number.parseInt(digits, 10)) })
              }}
              error={fieldErrors.taxRatePercent?.[0]}
              hint="Leave empty for no tax line. The amount is computed from the price, so it stays correct when the price changes."
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <SwitchField
              label="Price includes the tax"
              description="On: the listed amount already contains GST, as the company's own store states. Off: GST is added on top."
              checked={values.taxInclusive}
              onCheckedChange={(taxInclusive) => onChange({ taxInclusive })}
              error={fieldErrors.taxInclusive?.[0]}
            />
            <TextField
              label="Tax line override"
              value={values.taxDisplayText}
              onValueChange={(taxDisplayText) => onChange({ taxDisplayText })}
              maxLength={160}
              error={fieldErrors.taxDisplayText?.[0]}
              hint="Only to replace the computed line with wording copied verbatim from a listing."
            />
          </div>
        </>
      )}

      <SwitchField
        label="Show this price publicly"
        description="Off keeps the stored figure but shows “Request a quote” on the website."
        checked={values.showPrice}
        onCheckedChange={(showPrice) => onChange({ showPrice })}
        error={fieldErrors.showPrice?.[0]}
      />
    </div>
  )
}

/** Live rendering of exactly what the public site will show. */
export function PricePreview({ values, variants = [] }: { values: CommercialValues; variants?: { label: string; amount: number }[] }) {
  const display = productPriceDisplay({
    slug: "preview",
    mode: values.pricingMode,
    amount: values.priceAmount,
    currency: "INR",
    label: values.priceLabel,
    billingPeriod: values.billingPeriod,
    taxDisplayText: values.taxDisplayText,
    taxRatePercent: values.taxRatePercent,
    taxInclusive: values.taxInclusive,
    variants,
    subscription: EMPTY_SUBSCRIPTION,
    configuration: EMPTY_CONFIGURATION,
    showPrice: values.showPrice,
    validUntil: null,
  })

  return (
    <div className="rounded-xl border border-[#dde5f3] bg-[linear-gradient(145deg,#ffffff,#f3f7ff)] px-4 py-3.5">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#8f9ab0]">On the public site</p>
      {display.hasAmount ? (
        <>
          {display.label && <p className="mt-2 text-[11.5px] font-medium text-muted-foreground">{display.label}</p>}
          <p className="mt-0.5 flex items-baseline gap-1.5">
            {display.prefix && <span className="text-[12.5px] font-semibold text-muted-foreground">{display.prefix}</span>}
            <span className="text-[1.5rem] font-bold tracking-[-0.03em] text-ink">{formatRupees(display.amountInBase ?? 0)}</span>
            {display.period && <span className="text-[12.5px] font-medium text-muted-foreground">{display.period}</span>}
          </p>
          {display.taxAmountInBase !== null && (
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {display.taxOverride ?? taxLineFor(display.amountInBase ?? 0, display.taxRatePercent, display.taxInclusive)}
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-[15px] font-bold text-ink">{display.callToAction}</p>
      )}
    </div>
  )
}
