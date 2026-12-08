"use client"

import * as React from "react"
import type { FieldErrors } from "@/lib/admin/action-result"
import type { SubscriptionData } from "@/lib/admin/validation/pricing"
import { formatRupees } from "@/lib/pricing/format"
import { computeSubscriptionQuote } from "@/lib/pricing/subscription"
import { SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Repeater } from "../ui/list-editors"
import { amountFromInput } from "./pricing-fields"

/**
 * Duration × authorized-user terms for one product.
 *
 * Nothing here is published until `enabled` is on, and the product keeps its
 * ordinary purchase panel until it is. The per-user monthly amount may be left
 * empty: the page then tells the visitor the figure is being confirmed instead
 * of showing a number nobody has verified.
 */
export function SubscriptionFields({
  values,
  onChange,
  fieldErrors,
}: {
  values: SubscriptionData
  onChange: (patch: Partial<SubscriptionData>) => void
  fieldErrors: FieldErrors
}) {
  const number = (value: string, fallback: number) => {
    const parsed = Number.parseInt(value.replace(/[^\d]/g, ""), 10)
    return Number.isFinite(parsed) ? parsed : fallback
  }

  return (
    <div className="grid gap-5">
      <SwitchField
        label="Sell this product by subscription"
        description="On: the product page and the bag show a term selector and a user count instead of configuration options and an instance stepper."
        checked={values.enabled}
        onCheckedChange={(enabled) => onChange({ enabled })}
        error={fieldErrors["subscription.enabled"]?.[0]}
      />

      {values.enabled && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Price per user, per month (₹)"
              inputMode="numeric"
              value={values.unitAmount === null ? "" : String(values.unitAmount)}
              onValueChange={(value) => onChange({ unitAmount: amountFromInput(value) })}
              error={fieldErrors["subscription.unitAmount"]?.[0]}
              hint="Whole rupees. Leave empty while the figure is being confirmed — the page then invites a request instead of showing a total."
            />
            <TextField
              label="What one unit is called"
              value={values.unitLabel}
              onValueChange={(unitLabel) => onChange({ unitLabel })}
              maxLength={40}
              error={fieldErrors["subscription.unitLabel"]?.[0]}
              hint="Shown above the quantity control, e.g. “authorized user”."
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <TextField
              label="Minimum users"
              inputMode="numeric"
              value={String(values.minUsers)}
              onValueChange={(value) => onChange({ minUsers: number(value, 1) })}
              error={fieldErrors["subscription.minUsers"]?.[0]}
            />
            <TextField
              label="Maximum users"
              inputMode="numeric"
              value={String(values.maxUsers)}
              onValueChange={(value) => onChange({ maxUsers: number(value, 100) })}
              error={fieldErrors["subscription.maxUsers"]?.[0]}
              hint="Above this the page asks for a quotation."
            />
            <TextField
              label="Starting quantity"
              inputMode="numeric"
              value={String(values.defaultUsers)}
              onValueChange={(value) => onChange({ defaultUsers: number(value, 1) })}
              error={fieldErrors["subscription.defaultUsers"]?.[0]}
            />
          </div>

          <Repeater
            label="Terms"
            itemLabel="Term"
            items={values.terms}
            max={12}
            onChange={(terms) => onChange({ terms })}
            create={() => ({ months: 1, discountPercent: 0, published: false })}
            error={fieldErrors["subscription.terms"]?.[0]}
            hint="A term is only offered to customers once it is published. Verify with the vendor that a term this short may be resold before publishing it."
            render={(item, update, index) => (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Length (months)"
                    inputMode="numeric"
                    value={String(item.months)}
                    onValueChange={(value) => update({ months: number(value, 1) })}
                    error={fieldErrors[`subscription.terms.${index}.months`]?.[0]}
                  />
                  <TextField
                    label="Discount (%)"
                    inputMode="numeric"
                    value={String(item.discountPercent)}
                    onValueChange={(value) => update({ discountPercent: Math.min(90, number(value, 0)) })}
                    error={fieldErrors[`subscription.terms.${index}.discountPercent`]?.[0]}
                  />
                </div>
                <SwitchField
                  label="Published"
                  description="Off keeps the term stored but hides it from customers."
                  checked={item.published}
                  onCheckedChange={(published) => update({ published })}
                />
                {values.unitAmount !== null && (
                  <p className="text-[12px] text-muted-foreground">
                    One user for {item.months} month{item.months === 1 ? "" : "s"}:{" "}
                    <strong className="font-semibold text-ink">
                      {formatRupees(
                        computeSubscriptionQuote({
                          config: { ...values, terms: [{ ...item, published: true }] },
                          months: item.months,
                          users: 1,
                          taxRatePercent: null,
                          taxInclusive: true,
                        })?.netAmount ?? 0
                      )}
                    </strong>
                  </p>
                )}
              </>
            )}
          />

          <TextAreaField
            label="Note shown to customers"
            value={values.note}
            onValueChange={(note) => onChange({ note })}
            maxLength={400}
            rows={3}
            error={fieldErrors["subscription.note"]?.[0]}
            hint="Use this to distinguish your commercial package from the vendor's own published contract terms. Shown verbatim under the configurator."
          />
        </>
      )}
    </div>
  )
}
