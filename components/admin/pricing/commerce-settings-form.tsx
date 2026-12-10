"use client"

import * as React from "react"
import { Percent, Save, Wand2 } from "lucide-react"
import { applyDefaultTaxRateAction, updateCommerceSettingsAction } from "@/app/admin/_actions/pricing"
import { TAX_PRESENTATION_LABELS, type CommerceSettings } from "@/lib/admin/validation/commerce"
import { formatRupees, taxLineFor } from "@/lib/pricing/format"

import { Button } from "@/components/ui/button"
import { FormError, SwitchField, TextField } from "../ui/fields"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

/** A real catalogue price, so the preview shows the effect on something familiar. */
const SAMPLE_PRICE = 5_900

export function CommerceSettingsForm({
  initial,
  version,
  canEdit,
  productsWithoutRate,
}: {
  initial: CommerceSettings
  version: number
  canEdit: boolean
  productsWithoutRate: number
}) {
  const [values, setValues] = React.useState<CommerceSettings>(initial)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  const set = <K extends keyof CommerceSettings>(key: K) => (value: CommerceSettings[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const taxPreview = taxLineFor(SAMPLE_PRICE, values.defaultTaxRatePercent, values.defaultTaxInclusive)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-6">
        <FormError message={formError} />

        <Panel
          title={
            <span className="flex items-center gap-2">
              <Percent aria-hidden="true" className="size-4 text-primary" /> Tax
            </span>
          }
          description="Applied to any product that has no rate of its own. A product can always override it in its own pricing editor."
        >
          <div className="grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Default rate (%)"
                inputMode="numeric"
                value={values.defaultTaxRatePercent === null ? "" : String(values.defaultTaxRatePercent)}
                onValueChange={(value) => {
                  const digits = value.replace(/[^\d]/g, "")
                  set("defaultTaxRatePercent")(digits === "" ? null : Math.min(100, Number.parseInt(digits, 10)))
                }}
                error={fieldErrors.defaultTaxRatePercent?.[0]}
                hint="Leave empty to show no tax line at all."
              />
              <TextField
                label="Tax label"
                value={values.taxLabel}
                onValueChange={set("taxLabel")}
                maxLength={24}
                error={fieldErrors.taxLabel?.[0]}
                hint="The wording shown beside a price."
              />
            </div>

            <div className="grid gap-2">
              <span className="text-[12.5px] font-semibold text-ink">How the tax is shown on orders and invoices</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["single", "split"] as const).map((option) => (
                  <label
                    key={option}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition-colors ${
                      values.taxPresentation === option
                        ? "border-primary bg-primary/[0.05]"
                        : "border-[#dde5f3] bg-white hover:border-primary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="tax-presentation"
                      value={option}
                      checked={values.taxPresentation === option}
                      onChange={() => set("taxPresentation")(option)}
                      className="mt-0.5 size-3.5 accent-[var(--color-primary)]"
                    />
                    <span className="text-[12px] leading-relaxed text-ink">{TAX_PRESENTATION_LABELS[option]}</span>
                  </label>
                ))}
              </div>
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                Presentation only — the amount collected is identical, and each order still records whether the supply
                was intra-state, inter-state or an export. A GST tax invoice for an intra-state supply is normally
                expected to show CGST and SGST separately; check with your accountant before issuing live tax invoices
                as a single line.
              </p>
            </div>

            <SwitchField
              label="Prices include the tax"
              description="On: a listed amount already contains the tax, which is how the company's own store states it. Off: the tax is added on top."
              checked={values.defaultTaxInclusive}
              onCheckedChange={set("defaultTaxInclusive")}
              error={fieldErrors.defaultTaxInclusive?.[0]}
            />

            <div className="rounded-xl border border-[#dde5f3] bg-[linear-gradient(145deg,#ffffff,#f3f7ff)] px-4 py-3.5">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#8f9ab0]">On a {formatRupees(SAMPLE_PRICE)} price</p>
              <p className="mt-1.5 text-[13.5px] font-semibold text-ink">{taxPreview ?? "No tax line is shown."}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                The amount is computed from the price, so it stays correct when a price changes.
              </p>
            </div>

            {productsWithoutRate > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fbe3b6] bg-[#fff6e6] px-4 py-3.5">
                <p className="text-[12.5px] leading-relaxed text-[#9a5b00]">
                  <strong>{productsWithoutRate}</strong> priced product{productsWithoutRate === 1 ? " has" : "s have"} no tax rate and show no tax line.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  disabled={!canEdit || pending || values.defaultTaxRatePercent === null}
                  onClick={() =>
                    void run(() =>
                      applyDefaultTaxRateAction({ ratePercent: values.defaultTaxRatePercent ?? 0, inclusive: values.defaultTaxInclusive })
                    )
                  }
                >
                  <Wand2 className="size-4" /> Apply the default to them
                </Button>
              </div>
            )}
          </div>
        </Panel>

      </fieldset>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <Panel title="On the public site">
          <div className="space-y-4">
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Display currencies and exchange rates have moved to their own page, where each rate is published explicitly.
            </p>
            <Button
              className="w-full rounded-lg"
              disabled={!canEdit || pending || !dirty}
              onClick={() => void run(() => updateCommerceSettingsAction({ data: values, version }))}
            >
              <Save className="size-4" /> {dirty ? "Save" : "Saved"}
            </Button>
          </div>
        </Panel>
      </aside>
    </div>
  )
}
