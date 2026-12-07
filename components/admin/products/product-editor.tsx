"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ExternalLink, IndianRupee, Loader2, Save, Upload } from "lucide-react"
import { toast } from "sonner"
import { createProductAction, updateProductAction } from "@/app/admin/_actions/products"
import { ProductPreview } from "./product-preview"
import { ProductGalleryEditor } from "./product-gallery-editor"
import { Panel, surface } from "@/components/admin/ui/primitives"
import { FormError, SelectField, SwitchField, TextAreaField, TextField } from "@/components/admin/ui/fields"
import { Repeater, StringListEditor } from "@/components/admin/ui/list-editors"
import { MediaPicker } from "@/components/admin/ui/media-picker"
import { Button } from "@/components/ui/button"
import type { FieldErrors } from "@/lib/admin/action-result"
import { firstFieldError } from "@/lib/admin/action-result"
import { slugify } from "@/lib/admin/validation/editorial"
import type { MediaSummary } from "@/lib/admin/validation/media"
import {
  FULFILMENT_STATUS_LABELS,
  FULFILMENT_STATUSES,
  PRODUCT_BADGE_LABELS,
  PRODUCT_BADGES,
  PRODUCT_CATEGORIES,
  PRODUCT_DEPLOYMENTS,
  PRODUCT_STATUS_LABELS,
  PRODUCT_STATUSES,
  PRODUCT_TYPE_LABELS,
  PRODUCT_TYPES,
  type ProductInput,
} from "@/lib/admin/validation/product"
import { cn } from "@/lib/utils"

export interface ProductEditorPricing {
  summary: string
  /** Null before the product exists: there is no slug for a price to key on. */
  href: string | null
  canEdit: boolean
}

/**
 * The product editor: one form, seven sections, with a live preview beside it.
 *
 * Pricing is deliberately not editable here. It lives in `product_pricing`
 * under its own `pricing.edit` permission and its own audit action, so this
 * form shows the current published figure and links to that editor rather than
 * reimplementing it — there is one place a price can be changed, not two.
 */
export function ProductEditor({
  mode,
  productId,
  initial,
  initialMedia,
  productOptions,
  pricing,
  canPublish,
  provenance,
}: {
  mode: "create" | "edit"
  productId?: string
  initial: ProductInput
  /** Media summaries for images the product already uses, so the picker and
   *  the preview render real artwork on first paint rather than after a fetch. */
  initialMedia: Record<string, MediaSummary>
  productOptions: { slug: string; title: string }[]
  pricing: ProductEditorPricing
  canPublish: boolean
  provenance: string
}) {
  const router = useRouter()
  const [data, setData] = React.useState<ProductInput>(initial)
  const [media, setMedia] = React.useState<Record<string, MediaSummary>>(initialMedia)
  const [errors, setErrors] = React.useState<FieldErrors>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  // A slug the administrator has typed is never overwritten by the title.
  const [slugTouched, setSlugTouched] = React.useState(mode === "edit")

  const set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => {
    setData((previous) => ({ ...previous, [key]: value }))
  }

  const setTitle = (title: string) => {
    setData((previous) => ({ ...previous, title, slug: slugTouched ? previous.slug : slugify(title) }))
  }

  const rememberMedia = (asset: MediaSummary | null) => {
    if (asset) setMedia((previous) => ({ ...previous, [asset.id]: asset }))
  }

  const error = (field: string) => firstFieldError(errors, field)

  async function save(status?: ProductInput["status"]) {
    const payload: ProductInput = status ? { ...data, status } : data
    setSaving(true)
    setErrors({})
    setFormError(null)

    if (mode === "create") {
      const result = await createProductAction(payload)
      setSaving(false)
      if (!result.ok) return fail(result.error, result.fieldErrors)
      toast.success(result.message ?? "Product created.")
      // Leave the create route so a reload does not offer to create it again.
      router.push(`/admin/products/${result.data!.id}`)
      return
    }

    const result = await updateProductAction({ id: productId, data: payload })
    setSaving(false)
    if (!result.ok) return fail(result.error, result.fieldErrors)
    if (status) setData(payload)
    toast.success(result.message ?? "Saved.")
    router.refresh()
  }

  function fail(message: string, fieldErrors: FieldErrors | undefined) {
    setFormError(message)
    setErrors(fieldErrors ?? {})
    // Field errors are shown inline; the toast carries the summary only.
    toast.error(message)
  }

  const publishBlocked = data.status !== "published" && (!data.primaryImage || data.shortDescription.trim() === "")

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(21rem,26rem)]"
    >
      <div className="min-w-0 space-y-5">
        <FormError message={formError} />

        {/* ── A · Basic information ─────────────────────────────────────── */}
        <Panel title="Basic information" description="What the product is called and where it lives on the website.">
          <div className="space-y-4">
            <TextField
              label="Product name"
              value={data.title}
              onValueChange={setTitle}
              maxLength={200}
              required
              error={error("title")}
              placeholder="e.g. SAP S/4HANA"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Web address"
                value={data.slug}
                onValueChange={(value) => {
                  setSlugTouched(true)
                  set("slug", value)
                }}
                maxLength={160}
                error={error("slug")}
                hint={<>The product will be at <span className="font-mono">/products/{data.slug || "…"}</span></>}
              />
              <TextField
                label="SKU"
                value={data.sku}
                onValueChange={(value) => set("sku", value.toUpperCase())}
                maxLength={64}
                error={error("sku")}
                hint="Optional. Leave empty unless the business has assigned one — it appears on orders and invoices."
                placeholder="e.g. ST-S4H-CLD"
              />
            </div>
            <TextField
              label="Subtitle"
              value={data.subtitle}
              onValueChange={(value) => set("subtitle", value)}
              maxLength={240}
              error={error("subtitle")}
              hint="A short qualifier shown under the name on the product page."
            />
            <TextAreaField
              label="Short description"
              value={data.shortDescription}
              onValueChange={(value) => set("shortDescription", value)}
              maxLength={320}
              showCounter
              ideal={[80, 160]}
              requiredToPublish
              rows={2}
              error={error("shortDescription")}
              hint="The line on the catalogue card. Required before the product can be published."
            />
            <TextAreaField
              label="Full description"
              value={data.fullDescription}
              onValueChange={(value) => set("fullDescription", value)}
              maxLength={8000}
              rows={6}
              error={error("fullDescription")}
              hint="The body of the product page."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Family"
                value={data.category}
                onValueChange={(value) => set("category", value)}
                options={PRODUCT_CATEGORIES.map((value) => ({ value, label: value }))}
                error={error("category")}
              />
              <SelectField
                label="Deployment"
                value={data.deployment}
                onValueChange={(value) => set("deployment", value)}
                options={PRODUCT_DEPLOYMENTS.map((value) => ({ value, label: value }))}
                error={error("deployment")}
              />
              <SelectField
                label="Product type"
                value={data.productType}
                onValueChange={(value) => set("productType", value as ProductInput["productType"])}
                options={PRODUCT_TYPES.map((value) => ({ value, label: PRODUCT_TYPE_LABELS[value] }))}
                error={error("productType")}
              />
              <TextField
                label="Brand"
                value={data.brand}
                onValueChange={(value) => set("brand", value)}
                maxLength={80}
                error={error("brand")}
                hint="Only where the listing names one."
              />
            </div>
            {provenance && (
              <p className="rounded-lg bg-[#f4f7fc] px-3 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-ink">Source:</span> this product was recorded from the company&rsquo;s own site
                ({provenance}). Keep the name and description faithful to what the business actually offers.
              </p>
            )}
          </div>
        </Panel>

        {/* ── B · Media ─────────────────────────────────────────────────── */}
        <Panel title="Product media" description="The artwork shown on the catalogue card, the product page and in order e-mails.">
          <div className="space-y-5">
            <MediaPicker
              label="Main image"
              value={data.primaryImage}
              media={data.primaryImage ? media[data.primaryImage] ?? null : null}
              onChange={(id, asset) => {
                rememberMedia(asset)
                set("primaryImage", id)
              }}
              error={error("primaryImage")}
              requiredToPublish
              category="products"
              hint="Used wherever the product appears. A published product needs one."
            />
            <ProductGalleryEditor
              gallery={data.gallery}
              media={media}
              onChange={(gallery) => set("gallery", gallery)}
              onMediaResolved={rememberMedia}
              error={error("gallery")}
            />
          </div>
        </Panel>

        {/* ── C · Pricing (read-only; owned by the pricing editor) ──────── */}
        <Panel
          title="Pricing"
          description="Commercial information has its own editor, so a price is changed in exactly one place."
          actions={
            pricing.href ? (
              <Button type="button" variant="outline" size="sm" className="rounded-lg" render={<Link href={pricing.href} />}>
                <IndianRupee className="size-3.5" />
                {pricing.canEdit ? "Edit pricing" : "View pricing"}
              </Button>
            ) : null
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f8fafd] px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8f9ab0]">Published price</p>
              <p className="mt-0.5 text-[15px] font-bold text-ink">{pricing.summary}</p>
            </div>
            <p className="max-w-xs text-[12px] leading-relaxed text-muted-foreground">
              Amounts, tax treatment and duration variants live with the pricing record for this product.
            </p>
          </div>
        </Panel>

        {/* ── D · Configuration ─────────────────────────────────────────── */}
        <Panel title="Configuration" description="Only fill in what the business actually publishes for this product.">
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Availability"
                value={data.fulfilmentStatus}
                onValueChange={(value) => set("fulfilmentStatus", value as ProductInput["fulfilmentStatus"])}
                options={FULFILMENT_STATUSES.map((value) => ({ value, label: FULFILMENT_STATUS_LABELS[value] }))}
                error={error("fulfilmentStatus")}
              />
              <TextField
                label="Delivery estimate"
                value={data.deliveryEstimate}
                onValueChange={(value) => set("deliveryEstimate", value)}
                maxLength={120}
                error={error("deliveryEstimate")}
                hint="Only where the business states one. Leave empty rather than estimating."
                placeholder="e.g. 24–48 business hours"
              />
              {data.productType !== "physical" && (
                <>
                  <TextField
                    label="Licence type"
                    value={data.licenceType}
                    onValueChange={(value) => set("licenceType", value)}
                    maxLength={80}
                    error={error("licenceType")}
                  />
                  <TextField
                    label="Access duration"
                    value={data.accessDuration}
                    onValueChange={(value) => set("accessDuration", value)}
                    maxLength={80}
                    error={error("accessDuration")}
                    hint="Only when the listing publishes one."
                  />
                </>
              )}
            </div>

            <StringListEditor
              label="Key features"
              itemLabel="feature"
              items={data.features}
              onChange={(items) => set("features", items)}
              max={24}
              maxLength={240}
              error={error("features")}
            />

            <Repeater
              label="Specifications"
              itemLabel="specification"
              items={data.specifications}
              onChange={(items) => set("specifications", items)}
              create={() => ({ label: "", value: "" })}
              max={30}
              error={error("specifications")}
              render={(item, update) => (
                <div className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                  <TextField label="Label" value={item.label} onValueChange={(value) => update({ label: value })} maxLength={80} placeholder="e.g. Database" />
                  <TextField label="Value" value={item.value} onValueChange={(value) => update({ value })} maxLength={300} placeholder="e.g. SAP HANA 2.0" />
                </div>
              )}
            />

            <StringListEditor
              label="Requirements & compatibility"
              itemLabel="requirement"
              items={data.requirements}
              onChange={(items) => set("requirements", items)}
              max={16}
              maxLength={240}
              error={error("requirements")}
            />

            <StringListEditor
              label="Tags"
              itemLabel="tag"
              items={data.tags}
              onChange={(items) => set("tags", items)}
              max={16}
              maxLength={40}
              error={error("tags")}
              hint="Used for search and related products. Not shown on the card."
            />
          </div>
        </Panel>

        {/* ── E · Website display ───────────────────────────────────────── */}
        <Panel title="Website display" description="Where this product appears and how it is flagged.">
          <div className="space-y-4">
            <SwitchField
              label="Show in the catalogue"
              description="Uncheck to keep the product page reachable by address but out of the catalogue listing."
              checked={data.showInCatalogue}
              onCheckedChange={(checked) => set("showInCatalogue", checked)}
            />
            <SwitchField
              label="Featured"
              description="Featured products lead the catalogue and can be filtered on."
              checked={data.featured}
              onCheckedChange={(checked) => set("featured", checked)}
            />
            <SwitchField
              label="Show in the homepage showcase"
              description="Adds the product to the showcase section on the homepage."
              checked={data.showOnHomepage}
              onCheckedChange={(checked) => set("showOnHomepage", checked)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Badge"
                value={data.badge}
                onValueChange={(value) => set("badge", value as ProductInput["badge"])}
                options={PRODUCT_BADGES.map((value) => ({ value, label: PRODUCT_BADGE_LABELS[value] }))}
                error={error("badge")}
              />
              <TextField
                label="Display order"
                type="number"
                min={0}
                max={9999}
                value={String(data.displayOrder)}
                onValueChange={(value) => set("displayOrder", Math.max(0, Math.min(9999, Number.parseInt(value, 10) || 0)))}
                error={error("displayOrder")}
                hint="Lower numbers come first in the catalogue."
              />
            </div>
            <RelatedProducts
              value={data.relatedSlugs}
              options={productOptions.filter((option) => option.slug !== data.slug)}
              onChange={(slugs) => set("relatedSlugs", slugs)}
            />
          </div>
        </Panel>

        {/* ── F · SEO ───────────────────────────────────────────────────── */}
        <Panel title="Search engine listing" description="How the product page appears in search results and when shared.">
          <div className="space-y-4">
            <TextField
              label="SEO title"
              value={data.seoTitle}
              onValueChange={(value) => set("seoTitle", value)}
              maxLength={200}
              showCounter
              ideal={[30, 60]}
              error={error("seoTitle")}
              hint="Leave empty to use the product name."
            />
            <TextAreaField
              label="Meta description"
              value={data.seoDescription}
              onValueChange={(value) => set("seoDescription", value)}
              maxLength={320}
              showCounter
              ideal={[70, 155]}
              rows={2}
              error={error("seoDescription")}
              hint="Leave empty to use the short description."
            />
            <MediaPicker
              label="Social sharing image"
              value={data.seoImage}
              media={data.seoImage ? media[data.seoImage] ?? null : null}
              onChange={(id, asset) => {
                rememberMedia(asset)
                set("seoImage", id)
              }}
              error={error("seoImage")}
              category="products"
              hint="Leave empty to use the main product image."
            />
            <TextField
              label="Canonical path"
              value={data.canonicalPath}
              onValueChange={(value) => set("canonicalPath", value)}
              maxLength={300}
              error={error("canonicalPath")}
              hint="Only set this when the same content is published at another address. Start with /."
              placeholder="/products/…"
            />
            <SwitchField
              label="Ask search engines not to index this page"
              description="Use for a product that must stay reachable by link but out of search results."
              checked={data.seoNoIndex}
              onCheckedChange={(checked) => set("seoNoIndex", checked)}
            />
          </div>
        </Panel>
      </div>

      {/* ── Sticky sidebar: status, actions and the live preview ────────── */}
      <aside className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:self-start">
        <div className={cn(surface, "space-y-4 p-4")}>
          <SelectField
            label="Status"
            value={data.status}
            onValueChange={(value) => set("status", value as ProductInput["status"])}
            options={PRODUCT_STATUSES.map((value) => ({
              value,
              label: PRODUCT_STATUS_LABELS[value],
              disabled: value === "published" && !canPublish,
            }))}
            error={error("status")}
            hint={
              data.status === "published"
                ? "Live on the website."
                : data.status === "archived"
                  ? "Off the website. Past orders still show it."
                  : "Not on the website yet."
            }
          />

          <div className="flex flex-col gap-2">
            <Button type="submit" className="w-full rounded-lg" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {mode === "create" ? "Create product" : "Save changes"}
            </Button>
            {canPublish && data.status !== "published" && (
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-lg"
                disabled={saving || publishBlocked}
                onClick={() => void save("published")}
              >
                <Upload className="size-4" />
                Save and publish
              </Button>
            )}
            {publishBlocked && (
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                Add a main image and a short description to publish.
              </p>
            )}
            {mode === "edit" && data.status === "published" && (
              <Button
                type="button"
                variant="ghost"
                className="w-full rounded-lg"
                render={<Link href={`/products/${data.slug}`} target="_blank" rel="noreferrer" />}
              >
                <ExternalLink className="size-4" />
                Open full preview
              </Button>
            )}
          </div>
        </div>

        <ProductPreview data={data} media={media} priceSummary={pricing.summary} />
      </aside>
    </form>
  )
}

/** Related products: a checklist rather than free text, so a link cannot break. */
function RelatedProducts({
  value,
  options,
  onChange,
}: {
  value: string[]
  options: { slug: string; title: string }[]
  onChange: (slugs: string[]) => void
}) {
  const [query, setQuery] = React.useState("")
  const term = query.trim().toLowerCase()
  const visible = term ? options.filter((option) => option.title.toLowerCase().includes(term)) : options
  const atLimit = value.length >= 8

  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-semibold text-ink">Related products</p>
      <p className="text-[12.5px] text-muted-foreground">Shown at the foot of the product page. Choose up to 8.</p>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Filter products"
        aria-label="Filter related products"
        className="h-9 w-full rounded-lg border border-[#dbe2ee] px-3 text-[13px] outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
      />
      <ul className="max-h-56 overflow-y-auto rounded-lg border border-[#e3e8f2] p-1">
        {visible.length === 0 ? (
          <li className="px-2 py-3 text-center text-[12.5px] text-muted-foreground">No products match.</li>
        ) : (
          visible.map((option) => {
            const checked = value.includes(option.slug)
            return (
              <li key={option.slug}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors hover:bg-[#f4f7fc]",
                    !checked && atLimit && "cursor-not-allowed opacity-50"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && atLimit}
                    onChange={(event) =>
                      onChange(event.target.checked ? [...value, option.slug] : value.filter((slug) => slug !== option.slug))
                    }
                    className="size-4 rounded border-[#c8d2e4] text-primary focus-visible:ring-2 focus-visible:ring-primary/30"
                  />
                  <span className="min-w-0 truncate text-ink">{option.title}</span>
                </label>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
