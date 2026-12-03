"use client"

import * as React from "react"
import Image from "next/image"
import { AlertTriangle, Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { saveSeoAction } from "@/app/admin/_actions/seo"
import { SEO_GUIDANCE, seoWarnings, type SeoTargetType } from "@/lib/admin/validation/seo"
import type { MediaSummary } from "@/lib/admin/validation/media"
import type { SeoFormValues } from "@/lib/admin/seo-values"
import { cn } from "@/lib/utils"
import { FormError, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { MediaPicker } from "../ui/media-picker"
import { useAdminAction } from "../ui/use-admin-action"

/** Google-style result preview. Truncation mirrors typical display widths. */
function SerpPreview({ title, description, url }: { title: string; description: string; url: string }) {
  const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)
  return (
    <div className="rounded-xl border border-[#e3e8f2] bg-white p-4" aria-label="Search result preview">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Search preview</p>
      <div className="mt-2.5 max-w-[600px] font-[Arial,sans-serif]">
        <p className="truncate text-[12.5px] text-[#202124]">{url}</p>
        <p className="mt-0.5 text-[19px] leading-snug text-[#1a0dab]">{clip(title || "Page title", 62)}</p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-[#4d5156]">{clip(description || "The page's built-in description is used when this is empty.", 160)}</p>
      </div>
    </div>
  )
}

export function SeoForm({
  target,
  initial,
  ogImage,
  defaults,
  siteOrigin,
  canEdit,
}: {
  target: { type: SeoTargetType; key: string; route: string; important: boolean }
  initial: SeoFormValues
  ogImage: MediaSummary | null
  /** Built-in values shown as placeholders and in the preview when fields are empty. */
  defaults: { title: string; description: string }
  siteOrigin: string
  canEdit: boolean
}) {
  const [values, setValues] = React.useState(initial)
  const [image, setImage] = React.useState(ogImage)
  const [confirmNoindex, setConfirmNoindex] = React.useState(false)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const set = <K extends keyof SeoFormValues>(key: K) => (value: SeoFormValues[K]) => setValues((current) => ({ ...current, [key]: value }))
  const warnings = seoWarnings(values, target.important)
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void run(() => saveSeoAction({ targetType: target.type, targetKey: target.key, ...values, confirmNoindex }))
      }}
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]"
    >
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-5">
        <FormError message={formError} />
        <TextField
          label="Meta title"
          value={values.metaTitle}
          onValueChange={set("metaTitle")}
          placeholder={defaults.title}
          maxLength={SEO_GUIDANCE.metaTitle.max}
          showCounter
          ideal={SEO_GUIDANCE.metaTitle.ideal}
          error={fieldErrors.metaTitle?.[0]}
          hint="Leave empty to use the built-in title. Around 30–60 characters display fully."
        />
        <TextAreaField
          label="Meta description"
          value={values.metaDescription}
          onValueChange={set("metaDescription")}
          placeholder={defaults.description}
          maxLength={SEO_GUIDANCE.metaDescription.max}
          showCounter
          ideal={SEO_GUIDANCE.metaDescription.ideal}
          rows={3}
          error={fieldErrors.metaDescription?.[0]}
        />
        <TextField
          label="Canonical URL"
          value={values.canonicalUrl}
          onValueChange={set("canonicalUrl")}
          placeholder={target.route}
          error={fieldErrors.canonicalUrl?.[0]}
          hint="Defaults to this page's own address. Only change it to consolidate duplicate pages."
        />
        <div className="grid gap-5 rounded-xl border border-[#e8edf5] bg-[#fbfcfe] p-4">
          <p className="text-[13px] font-semibold text-ink">Social sharing (Open Graph)</p>
          <TextField label="Social title" value={values.ogTitle} onValueChange={set("ogTitle")} placeholder="Uses the meta title" maxLength={200} error={fieldErrors.ogTitle?.[0]} />
          <TextAreaField label="Social description" value={values.ogDescription} onValueChange={set("ogDescription")} placeholder="Uses the meta description" maxLength={400} rows={2} error={fieldErrors.ogDescription?.[0]} />
          <MediaPicker
            label="Social image"
            value={values.ogImageId}
            media={image}
            onChange={(id, media) => {
              set("ogImageId")(id)
              setImage(media)
            }}
            category="banners"
            hint="1200×630 px works best. Leave empty to use the site default."
            error={fieldErrors.ogImageId?.[0]}
          />
        </div>
        <div className="space-y-4 rounded-xl border border-[#e8edf5] bg-white p-4">
          <SwitchField label="Allow search engines to index this page" description="Turn off only for pages that must not appear in search results." checked={values.robotsIndex} onCheckedChange={set("robotsIndex")} error={fieldErrors.robotsIndex?.[0]} />
          <SwitchField label="Allow search engines to follow links" checked={values.robotsFollow} onCheckedChange={set("robotsFollow")} />
          {!values.robotsIndex && target.important && (
            <label className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900">
              <input type="checkbox" checked={confirmNoindex} onChange={(event) => setConfirmNoindex(event.target.checked)} className="mt-0.5 size-4 accent-amber-600" />
              <span>
                <span className="font-semibold">This is a primary page.</span> I understand noindex will remove it from search results.
              </span>
            </label>
          )}
        </div>
        <TextAreaField
          label="Structured data (JSON-LD, optional)"
          value={values.structuredData}
          onValueChange={set("structuredData")}
          rows={6}
          className="font-mono"
          placeholder='{ "@context": "https://schema.org", "@type": "Organization", … }'
          error={fieldErrors.structuredData?.[0]}
          hint="Advanced. Only factual, verified information. Leave empty if unsure."
        />
      </fieldset>

      <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <SerpPreview title={values.metaTitle || defaults.title} description={values.metaDescription || defaults.description} url={`${siteOrigin}${values.canonicalUrl.startsWith("/") ? values.canonicalUrl : target.route}`} />
        <div className="overflow-hidden rounded-xl border border-[#e3e8f2] bg-white">
          <div className="relative aspect-[1200/630] bg-[#eef2f8]">
            {image ? <Image src={image.url} alt={image.altText} fill unoptimized className="object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">Site default image</span>}
          </div>
          <div className="space-y-0.5 p-3">
            <p className="text-[11px] uppercase text-muted-foreground">{siteOrigin.replace(/^https?:\/\//, "")}</p>
            <p className="truncate text-[13.5px] font-semibold text-ink">{values.ogTitle || values.metaTitle || defaults.title}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{values.ogDescription || values.metaDescription || defaults.description}</p>
          </div>
        </div>
        {warnings.length > 0 && (
          <ul className="space-y-1.5 rounded-xl border border-[#f3dfb8] bg-[#fffaf0] p-3 text-[12.5px] text-[#7a4a00]">
            {warnings.map((warning) => (
              <li key={warning.message} className="flex gap-2">
                <AlertTriangle className="mt-px size-3.5 shrink-0" /> {warning.message}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <Button type="submit" className={cn("w-full rounded-lg")} disabled={pending || !dirty}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save SEO
          </Button>
        )}
      </div>
    </form>
  )
}
