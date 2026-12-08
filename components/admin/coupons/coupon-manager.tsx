"use client"

import * as React from "react"
import { Plus, Save, Trash2, X } from "lucide-react"
import { deleteCouponAction, saveCouponAction } from "@/app/admin/_actions/coupons"
import {
  COUPON_DISCOUNT_TYPES,
  COUPON_DISCOUNT_TYPE_LABELS,
  EMPTY_COUPON,
  type CouponData,
  type CouponDiscountType,
} from "@/lib/admin/validation/coupon"
import { formatRupees } from "@/lib/pricing/format"
import type { CouponListItem } from "@/lib/server/services/coupon-service"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { FormError, SelectField, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Badge, EmptyState, Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"
import { amountFromInput } from "../pricing/pricing-fields"

const STATE_TONES = {
  active: "green",
  scheduled: "blue",
  expired: "amber",
  exhausted: "amber",
  inactive: "neutral",
} as const

const STATE_LABELS = {
  active: "Active",
  scheduled: "Scheduled",
  expired: "Expired",
  exhausted: "Limit reached",
  inactive: "Inactive",
} as const

function worth(coupon: Pick<CouponData, "discountType" | "discountValue">) {
  return coupon.discountType === "percent" ? `${coupon.discountValue}% off` : `${formatRupees(coupon.discountValue)} off`
}

/**
 * Coupon list and editor on one surface.
 *
 * Everything an administrator can set here is re-checked on the server when a
 * customer applies the code, so this screen never becomes the place a discount
 * is enforced — only the place it is defined.
 */
export function CouponManager({
  coupons,
  products,
  canEdit,
  canCreate,
  canDelete,
}: {
  coupons: CouponListItem[]
  products: { slug: string; title: string }[]
  canEdit: boolean
  canCreate: boolean
  canDelete: boolean
}) {
  const [editing, setEditing] = React.useState<CouponData | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState<CouponListItem | null>(null)
  const { run, pending, fieldErrors, formError } = useAdminAction()

  const patch = (next: Partial<CouponData>) => setEditing((current) => (current ? { ...current, ...next } : current))

  return (
    <div className="space-y-6">
      {editing ? (
        <Panel
          title={editing.id ? `Edit ${editing.code || "coupon"}` : "New coupon"}
          description="A blank eligibility list means no restriction. Dates are inclusive."
          actions={
            <Button variant="ghost" size="sm" className="rounded-lg" onClick={() => setEditing(null)}>
              <X className="size-4" /> Close
            </Button>
          }
        >
          <fieldset disabled={!canEdit || pending} className="grid gap-5">
            <FormError message={formError} />

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Code"
                value={editing.code}
                onValueChange={(code) => patch({ code: code.toUpperCase() })}
                maxLength={40}
                required
                error={fieldErrors.code?.[0]}
                hint="Letters, digits, hyphens and underscores. Matched case-insensitively."
                className="[&_input]:font-mono [&_input]:uppercase [&_input]:tracking-wider"
              />
              <TextField
                label="Description"
                value={editing.description}
                onValueChange={(description) => patch({ description })}
                maxLength={160}
                error={fieldErrors.description?.[0]}
                hint="Shown to the customer beside the applied code."
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                label="Discount type"
                value={editing.discountType}
                onValueChange={(value) => patch({ discountType: value as CouponDiscountType })}
                options={COUPON_DISCOUNT_TYPES.map((type) => ({ value: type, label: COUPON_DISCOUNT_TYPE_LABELS[type] }))}
                error={fieldErrors.discountType?.[0]}
              />
              <TextField
                label={editing.discountType === "percent" ? "Discount (%)" : "Discount (₹)"}
                inputMode="numeric"
                value={String(editing.discountValue)}
                onValueChange={(value) => patch({ discountValue: amountFromInput(value) ?? 0 })}
                error={fieldErrors.discountValue?.[0]}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Valid from"
                type="date"
                value={editing.startsOn ?? ""}
                onValueChange={(value) => patch({ startsOn: value === "" ? null : value })}
                error={fieldErrors.startsOn?.[0]}
                hint="Optional. Before this date the code is refused as “not valid yet”."
              />
              <TextField
                label="Expires on"
                type="date"
                value={editing.expiresOn ?? ""}
                onValueChange={(value) => patch({ expiresOn: value === "" ? null : value })}
                error={fieldErrors.expiresOn?.[0]}
                hint="Optional and inclusive — the code still works on this date."
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Minimum order (₹)"
                inputMode="numeric"
                value={editing.minSubtotal === null ? "" : String(editing.minSubtotal)}
                onValueChange={(value) => patch({ minSubtotal: amountFromInput(value) })}
                error={fieldErrors.minSubtotal?.[0]}
                hint="Checked against the amount before any discount. Empty for none."
              />
              <TextField
                label="Redemption limit"
                inputMode="numeric"
                value={editing.maxRedemptions === null ? "" : String(editing.maxRedemptions)}
                onValueChange={(value) => patch({ maxRedemptions: amountFromInput(value) })}
                error={fieldErrors.maxRedemptions?.[0]}
                hint="Total across all customers. Empty for unlimited."
              />
            </div>

            <TextField
              label="Eligible subscription lengths"
              value={editing.durationMonths.join(", ")}
              onValueChange={(value) =>
                patch({
                  durationMonths: value
                    .split(",")
                    .map((part) => Number.parseInt(part.replace(/[^\d]/g, ""), 10))
                    .filter((months) => Number.isFinite(months) && months > 0),
                })
              }
              error={fieldErrors.durationMonths?.[0]}
              hint="Months, comma separated — e.g. “3, 6”. Empty means every length."
            />

            <ProductEligibility
              products={products}
              selected={editing.productSlugs}
              onChange={(productSlugs) => patch({ productSlugs })}
              error={fieldErrors.productSlugs?.[0]}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <SwitchField
                label="May be combined with the term discount"
                description="Off (the default): the coupon and the subscription term discount never stack — the better of the two is applied."
                checked={editing.stackable}
                onCheckedChange={(stackable) => patch({ stackable })}
              />
              <SwitchField
                label="Active"
                description="Off withdraws the code immediately without deleting it or its history."
                checked={editing.active}
                onCheckedChange={(active) => patch({ active })}
              />
            </div>

            <TextAreaField
              label="Internal notes"
              value={editing.notes}
              onValueChange={(notes) => patch({ notes })}
              maxLength={2000}
              rows={3}
              hint="Never shown on the public site."
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                className="rounded-lg"
                disabled={!canEdit || pending}
                onClick={() => void run(() => saveCouponAction(editing), { onSuccess: () => setEditing(null) })}
              >
                <Save className="size-4" /> {editing.id ? "Save coupon" : "Create coupon"}
              </Button>
              <Button variant="outline" className="rounded-lg" disabled={pending} onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </fieldset>
        </Panel>
      ) : (
        <div className="flex justify-end">
          <Button className="rounded-lg" disabled={!canCreate} onClick={() => setEditing({ ...EMPTY_COUPON })}>
            <Plus className="size-4" /> New coupon
          </Button>
        </div>
      )}

      <Panel title="All coupons" description={`${coupons.length} code${coupons.length === 1 ? "" : "s"}.`}>
        {coupons.length === 0 ? (
          <EmptyState
            title="No coupons yet"
            description="Create one and customers can apply it on a subscription product's page or in the bag."
          />
        ) : (
          <ul className="divide-y divide-[#eceff6]">
            {coupons.map((coupon) => (
              <li key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13.5px] font-bold uppercase tracking-wider text-ink">{coupon.code}</span>
                    <Badge tone={STATE_TONES[coupon.state]}>{STATE_LABELS[coupon.state]}</Badge>
                    {coupon.stackable && <Badge tone="blue" dot={false}>Stackable</Badge>}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                    {worth(coupon)}
                    {coupon.description ? ` · ${coupon.description}` : ""}
                    {coupon.expiresOn ? ` · until ${coupon.expiresOn}` : ""}
                    {coupon.maxRedemptions !== null
                      ? ` · ${coupon.redeemedCount}/${coupon.maxRedemptions} used`
                      : coupon.redeemedCount > 0
                        ? ` · ${coupon.redeemedCount} used`
                        : ""}
                    {coupon.productSlugs.length > 0 ? ` · ${coupon.productSlugs.length} product(s)` : " · all products"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" className="rounded-lg" disabled={!canEdit} onClick={() => setEditing({ ...coupon })}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={!canDelete}
                    onClick={() => setConfirmDelete(coupon)}
                    aria-label={`Delete ${coupon.code}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.code ?? "coupon"}?`}
        description={
          confirmDelete && confirmDelete.redeemedCount > 0
            ? `This code has been redeemed ${confirmDelete.redeemedCount} time(s). Deleting it removes the definition; requests that already used it keep their own record. Switching it off instead keeps the history here.`
            : "This removes the code. Switching it off instead keeps it available to reinstate."
        }
        confirmLabel="Delete coupon"
        pending={pending}
        onConfirm={() =>
          void run(() => deleteCouponAction({ id: confirmDelete!.id }), { onSuccess: () => setConfirmDelete(null) })
        }
      />
    </div>
  )
}

/** Product eligibility as checkboxes, because a slug list invites typos. */
function ProductEligibility({
  products,
  selected,
  onChange,
  error,
}: {
  products: { slug: string; title: string }[]
  selected: string[]
  onChange: (slugs: string[]) => void
  error?: string
}) {
  const [query, setQuery] = React.useState("")
  const filtered = query.trim()
    ? products.filter((product) => product.title.toLowerCase().includes(query.trim().toLowerCase()))
    : products

  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold text-ink">Eligible products</legend>
      <p className="text-[12.5px] text-muted-foreground">
        {selected.length === 0 ? "No products selected — the coupon applies to every product." : `${selected.length} selected.`}
      </p>
      <TextField label="Filter" value={query} onValueChange={setQuery} placeholder="Search products" className="max-w-sm" />
      <div className="max-h-60 overflow-y-auto rounded-xl border border-[#e3e8f2] bg-[#fbfcfe] p-2">
        <ul className="grid gap-0.5 sm:grid-cols-2">
          {filtered.map((product) => {
            const checked = selected.includes(product.slug)
            return (
              <li key={product.slug}>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-ink hover:bg-white">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onChange(checked ? selected.filter((slug) => slug !== product.slug) : [...selected, product.slug])}
                    className="mt-0.5 size-3.5 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="min-w-0">{product.title}</span>
                </label>
              </li>
            )
          })}
        </ul>
      </div>
      {selected.length > 0 && (
        <Button type="button" variant="ghost" size="sm" className="rounded-lg" onClick={() => onChange([])}>
          Clear selection
        </Button>
      )}
      {error && <p className="text-[12.5px] font-medium text-destructive">{error}</p>}
    </fieldset>
  )
}
