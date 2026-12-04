"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createServiceAction, deleteServiceAction, publishServiceAction, restoreServiceRevisionAction, unpublishServiceAction, updateServiceAction } from "@/app/admin/_actions/services"
import { SERVICE_LAYOUT_LABELS, SERVICE_LAYOUTS, serviceInputSchema, serviceRequiredErrors, type ServiceData } from "@/lib/admin/validation/editorial"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { EditorTabs } from "../editorial/editor-tabs"
import { PublishPanel, RevisionList, useUnsavedChangesWarning, type RevisionItem } from "../editorial/publish-panel"
import { SlugField } from "../editorial/slug-field"
import type { SeoFormValues } from "@/lib/admin/seo-values"
import { SeoForm } from "../seo/seo-form"
import { CommercialFields, PricePreview } from "../pricing/pricing-fields"
import { FormError, SelectField, TextAreaField, TextField } from "../ui/fields"
import { Repeater, StringListEditor } from "../ui/list-editors"
import { MediaPicker } from "../ui/media-picker"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

export interface ServiceEditorProps {
  initial: ServiceData
  meta: {
    id: string | null
    status: string
    publishedSlug: string | null
    publishedAt: string | null
    updatedAt: string | null
    updatedByName: string | null
    hasUnpublishedChanges: boolean
  }
  media: Record<string, MediaSummary>
  revisions: RevisionItem[]
  seo: { values: SeoFormValues; ogImage: MediaSummary | null; siteOrigin: string } | null
  permissions: { edit: boolean; publish: boolean; delete: boolean; seo: boolean; uploadMedia: boolean }
}

export function ServiceEditor({ initial, meta, media: initialMedia, revisions, seo, permissions }: ServiceEditorProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<ServiceData>(initial)
  const [media, setMedia] = React.useState(initialMedia)
  const [tab, setTab] = React.useState<"content" | "seo" | "history">("content")
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const isNew = !meta.id
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)

  const set = <K extends keyof ServiceData>(key: K) => (value: ServiceData[K]) => setValues((current) => ({ ...current, [key]: value }))
  const remember = (asset: MediaSummary | null) => asset && setMedia((current) => ({ ...current, [asset.id]: asset }))
  const required = serviceInputSchema.safeParse(values)
  const missing = required.success ? Object.values(serviceRequiredErrors(required.data)).flat() : []
  const canEdit = isNew ? true : permissions.edit

  const save = () => {
    if (isNew) {
      void run(() => createServiceAction(values), { refresh: false, onSuccess: (data) => data && router.replace(`/admin/services/${data.id}`) })
    } else {
      void run(() => updateServiceAction({ id: meta.id, data: values, expectedUpdatedAt: meta.updatedAt ?? undefined }))
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <EditorTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "content", label: "Content" },
            { value: "seo", label: "Search & social", disabled: isNew || !seo },
            { value: "history", label: "Revisions", disabled: isNew },
          ]}
        />

        {tab === "content" && (
          <fieldset disabled={!canEdit || pending} className="space-y-6">
            <FormError message={formError} />
            <Panel title="Service details" description="Shown on the /services page and the service's own page.">
              <div className="grid gap-5">
                <TextField
                  label="Title"
                  value={values.title}
                  onValueChange={(title) => setValues((current) => ({ ...current, title, slug: isNew && (current.slug === "" || current.slug === slugifyLoose(current.title)) ? slugifyLoose(title) : current.slug }))}
                  maxLength={160}
                  error={fieldErrors.title?.[0]}
                  required
                />
                <SlugField prefix="/services/" value={values.slug} onChange={set("slug")} title={values.title} error={fieldErrors.slug?.[0]} publishedSlug={meta.publishedSlug} />
                <TextField label="Category" value={values.category} onValueChange={set("category")} maxLength={80} requiredToPublish error={fieldErrors.category?.[0]} hint="Short label shown in the service index, e.g. “Basis administration”." />
                <TextAreaField label="Short description" value={values.shortDescription} onValueChange={set("shortDescription")} maxLength={320} showCounter rows={2} requiredToPublish error={fieldErrors.shortDescription?.[0]} />
                <TextAreaField
                  label="Full description"
                  value={values.fullDescription}
                  onValueChange={set("fullDescription")}
                  maxLength={6000}
                  rows={7}
                  error={fieldErrors.fullDescription?.[0]}
                  hint="Plain text. Separate paragraphs with a blank line. Shown on the service detail page."
                />
              </div>
            </Panel>

            <Panel title="Images">
              <div className="grid gap-5">
                <MediaPicker
                  label="Cover image"
                  value={values.coverImageId}
                  media={values.coverImageId ? media[values.coverImageId] ?? null : null}
                  onChange={(id, asset) => {
                    remember(asset)
                    set("coverImageId")(id)
                  }}
                  category="services"
                  requiredToPublish
                  canUpload={permissions.uploadMedia}
                  error={fieldErrors.coverImageId?.[0]}
                />
                <Repeater
                  label="Gallery"
                  itemLabel="Image"
                  items={values.gallery}
                  max={12}
                  onChange={set("gallery")}
                  create={() => ({ mediaId: "", caption: "" })}
                  error={fieldErrors.gallery?.[0]}
                  render={(item, update, index) => (
                    <>
                      <MediaPicker
                        label="Image"
                        value={item.mediaId || null}
                        media={item.mediaId ? media[item.mediaId] ?? null : null}
                        onChange={(id, asset) => {
                          remember(asset)
                          update({ mediaId: id ?? "" })
                        }}
                        category="services"
                        canUpload={permissions.uploadMedia}
                        error={fieldErrors[`gallery.${index}.mediaId`]?.[0]}
                      />
                      <TextField label="Caption" value={item.caption} onValueChange={(caption) => update({ caption })} maxLength={200} />
                    </>
                  )}
                />
              </div>
            </Panel>

            <Panel title="Scope">
              <div className="grid gap-6">
                <StringListEditor
                  label="Key features"
                  itemLabel="Feature"
                  items={values.keyFeatures}
                  onChange={set("keyFeatures")}
                  max={16}
                  requiredToPublish
                  error={fieldErrors.keyFeatures?.[0]}
                  hint="Concrete deliverables, one per line. Add key features or technical scope before publishing."
                />
                <Repeater
                  label="Technical scope"
                  itemLabel="Stage"
                  items={values.technicalScope}
                  onChange={set("technicalScope")}
                  create={() => ({ title: "", description: "" })}
                  hint="Ordered stages shown by the “Process” layout."
                  render={(item, update, index) => (
                    <>
                      <TextField label="Stage title" value={item.title} onValueChange={(title) => update({ title })} maxLength={80} error={fieldErrors[`technicalScope.${index}.title`]?.[0]} />
                      <TextAreaField label="Description" value={item.description} onValueChange={(description) => update({ description })} maxLength={400} rows={2} />
                    </>
                  )}
                />
              </div>
            </Panel>

            <Panel
              title="Pricing & commercial information"
              description="Services default to “Request a quote”: the company publishes no fixed service fee. Only switch to an amount once the business has verified one."
            >
              <div className="grid gap-5">
                <CommercialFields
                  values={values.pricing}
                  onChange={(patch) => setValues((current) => ({ ...current, pricing: { ...current.pricing, ...patch } }))}
                  fieldErrors={Object.fromEntries(Object.entries(fieldErrors).map(([key, value]) => [key.replace(/^pricing\./, ""), value]))}
                  amountHint="Whole rupees. Only enter a figure the business has confirmed for this service."
                  periodHint="Leave empty unless the business has confirmed a billing period."
                />
                <TextAreaField
                  label="Pricing description"
                  value={values.pricing.pricingDescription}
                  onValueChange={(pricingDescription) => setValues((current) => ({ ...current, pricing: { ...current.pricing, pricingDescription } }))}
                  maxLength={240}
                  rows={2}
                  hint="One public sentence under the price, e.g. what the fee covers."
                  error={fieldErrors["pricing.pricingDescription"]?.[0]}
                />
                <PricePreview values={values.pricing} />
              </div>
            </Panel>

            <Panel title="Presentation">
              <SelectField
                label="Layout on the /services page"
                value={values.layout}
                onValueChange={(value) => set("layout")(value as ServiceData["layout"])}
                options={SERVICE_LAYOUTS.map((value) => ({ value, label: SERVICE_LAYOUT_LABELS[value] }))}
              />
            </Panel>
          </fieldset>
        )}

        {tab === "seo" && seo && meta.id && (
          <SeoForm
            target={{ type: "service", key: meta.id, route: `/services/${meta.publishedSlug ?? values.slug}`, important: false }}
            initial={seo.values}
            ogImage={seo.ogImage}
            defaults={{ title: values.title, description: values.shortDescription }}
            siteOrigin={seo.siteOrigin}
            canEdit={permissions.seo}
          />
        )}

        {tab === "history" && meta.id && (
          <RevisionList
            revisions={revisions}
            canRestore={permissions.edit}
            pending={pending}
            onRestore={(revisionId) => void run(() => restoreServiceRevisionAction({ id: meta.id, revisionId }))}
          />
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <PublishPanel
          entityLabel="service"
          status={meta.status}
          isNew={isNew}
          dirty={dirty}
          pending={pending}
          hasUnpublishedChanges={meta.hasUnpublishedChanges}
          publishedAt={meta.publishedAt}
          updatedAt={meta.updatedAt}
          updatedByName={meta.updatedByName}
          canEdit={canEdit}
          canPublish={permissions.publish}
          canDelete={permissions.delete}
          liveHref={meta.publishedSlug ? `/services/${meta.publishedSlug}` : null}
          previewHref={meta.id ? `/api/preview?path=${encodeURIComponent(`/services/${initial.slug}`)}` : null}
          deleteConfirmText={meta.status === "published" ? initial.slug : undefined}
          requiredHints={missing}
          onSave={save}
          onPublish={() => void run(() => publishServiceAction({ id: meta.id, data: dirty ? values : undefined, expectedUpdatedAt: meta.updatedAt ?? undefined }))}
          onUnpublish={() => void run(() => unpublishServiceAction({ id: meta.id }))}
          onDelete={() => void run(() => deleteServiceAction({ id: meta.id }), { refresh: false, onSuccess: () => router.replace("/admin/services") })}
        />
      </aside>
    </div>
  )
}

function slugifyLoose(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
}
