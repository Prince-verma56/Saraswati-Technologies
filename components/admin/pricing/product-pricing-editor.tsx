"use client"

import * as React from "react"
import Link from "next/link"
import { ExternalLink, RotateCcw, Save } from "lucide-react"
import { resetProductPricingAction, saveProductPricingAction } from "@/app/admin/_actions/pricing"
import type { ProductPricingData } from "@/lib/admin/validation/pricing"
import { Button } from "@/components/ui/button"
import { FormError, TextAreaField, TextField } from "../ui/fields"
import { Repeater } from "../ui/list-editors"
import { Badge, Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"
import { CommercialFields, PricePreview, amountFromInput } from "./pricing-fields"
import { SubscriptionFields } from "./subscription-fields"

export interface ProductPricingEditorProps {
  product: { slug: string; title: string; category: string; deployment: string }
  initial: ProductPricingData
  stored: boolean
  updatedAt: string | null
  canEdit: boolean
}

export function ProductPricingEditor({ product, initial, stored, canEdit }: ProductPricingEditorProps) {
  const [values, setValues] = React.useState<ProductPricingData>(initial)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  const patch = (next: Partial<ProductPricingData>) => setValues((current) => ({ ...current, ...next }))

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-6">
        <FormError message={formError} />

        <Panel
          title="Pricing"
          description="What visitors see on the product card, the catalogue and the product page. Saving publishes immediately and clears the public cache."
        >
          <CommercialFields values={values} onChange={patch} fieldErrors={fieldErrors} />
        </Panel>

        <Panel
          title="Configuration options"
          description="Only the options the business actually publishes for this product. With two or more options the product can use “Starting from”."
        >
          <Repeater
            label="Options"
            itemLabel="Option"
            items={values.variants}
            max={12}
            onChange={(variants) => patch({ variants })}
            create={() => ({ label: "", amount: 0, note: "" })}
            error={fieldErrors.variants?.[0]}
            hint="The label is shown to visitors exactly as written, e.g. “3 Month · 1 User”."
            render={(item, update, index) => (
              <>
                <TextField
                  label="Option label"
                  value={item.label}
                  onValueChange={(label) => update({ label })}
                  maxLength={80}
                  error={fieldErrors[`variants.${index}.label`]?.[0]}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Amount (₹)"
                    inputMode="numeric"
                    value={item.amount ? String(item.amount) : ""}
                    onValueChange={(value) => update({ amount: amountFromInput(value) ?? 0 })}
                    error={fieldErrors[`variants.${index}.amount`]?.[0]}
                  />
                  <TextField label="Note" value={item.note} onValueChange={(note) => update({ note })} maxLength={80} hint="Optional, e.g. “Dedicated server”." />
                </div>
              </>
            )}
          />
        </Panel>

        <Panel
          title="Subscription terms"
          description="For a product sold by duration and authorized users rather than by instance. Leave the switch off for everything else."
        >
          <SubscriptionFields
            values={values.subscription}
            onChange={(patch) => patch && setValues((current) => ({ ...current, subscription: { ...current.subscription, ...patch } }))}
            fieldErrors={fieldErrors}
          />
        </Panel>

        <Panel title="Internal record" description="Never shown on the public site. Use it to record where a figure came from and who verified it.">
          <div className="grid gap-5">
            <TextAreaField
              label="Pricing notes"
              value={values.pricingNotes}
              onValueChange={(pricingNotes) => patch({ pricingNotes })}
              maxLength={2000}
              rows={4}
              error={fieldErrors.pricingNotes?.[0]}
            />
            <TextField
              label="Valid until"
              type="date"
              value={values.validUntil ?? ""}
              onValueChange={(value) => patch({ validUntil: value === "" ? null : value })}
              error={fieldErrors.validUntil?.[0]}
              hint="Optional. After this date the price is hidden and the product falls back to “Request a quote”."
            />
          </div>
        </Panel>
      </fieldset>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <Panel title="Preview">
          <div className="space-y-4">
            <PricePreview values={values} variants={values.variants} />
            <dl className="grid gap-2 text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Product</dt>
                <dd className="truncate font-semibold text-ink">{product.title}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Deployment</dt>
                <dd className="font-medium text-ink">{product.deployment}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Stored in database</dt>
                <dd>{stored ? <Badge tone="green">Yes</Badge> : <Badge tone="amber">Built-in figure</Badge>}</dd>
              </div>
            </dl>

            <div className="grid gap-2">
              <Button
                className="w-full rounded-lg"
                disabled={!canEdit || pending || !dirty}
                onClick={() => void run(() => saveProductPricingAction(values))}
              >
                <Save className="size-4" /> {dirty ? "Save price" : "Saved"}
              </Button>
              <Button
                variant="outline"
                className="w-full rounded-lg"
                disabled={!canEdit || pending}
                onClick={() => void run(() => resetProductPricingAction({ slug: product.slug }), { onSuccess: () => setValues(initial) })}
              >
                <RotateCcw className="size-4" /> Restore verified figure
              </Button>
              <Button variant="ghost" className="w-full rounded-lg" render={<Link href={`/products/${product.slug}`} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink className="size-4" /> View product page
              </Button>
            </div>
          </div>
        </Panel>
      </aside>
    </div>
  )
}
