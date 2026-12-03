"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  createCaseStudyAction,
  deleteCaseStudyAction,
  publishCaseStudyAction,
  restoreCaseStudyRevisionAction,
  unpublishCaseStudyAction,
  updateCaseStudyAction,
} from "@/app/admin/_actions/case-studies"
import { caseStudyInputSchema, caseStudyRequiredErrors, slugify, type CaseStudyData } from "@/lib/admin/validation/editorial"
import type { MediaSummary } from "@/lib/admin/validation/media"
import type { SeoFormValues } from "@/lib/admin/seo-values"
import { EditorTabs } from "../editorial/editor-tabs"
import { PublishPanel, RevisionList, useUnsavedChangesWarning, type RevisionItem } from "../editorial/publish-panel"
import { SlugField } from "../editorial/slug-field"
import { SeoForm } from "../seo/seo-form"
import { FormError, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Repeater } from "../ui/list-editors"
import { MediaPicker } from "../ui/media-picker"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

export interface CaseStudyEditorProps {
  initial: CaseStudyData
  meta: { id: string | null; status: string; publishedSlug: string | null; publishedAt: string | null; updatedAt: string | null; updatedByName: string | null; hasUnpublishedChanges: boolean }
  media: Record<string, MediaSummary>
  revisions: RevisionItem[]
  seo: { values: SeoFormValues; ogImage: MediaSummary | null; siteOrigin: string } | null
  permissions: { edit: boolean; publish: boolean; delete: boolean; seo: boolean; uploadMedia: boolean }
}

const NARRATIVE: { key: "challenge" | "scopeOfWork" | "solution" | "outcome"; label: string; hint: string; required: boolean }[] = [
  { key: "challenge", label: "Challenge", hint: "The situation and constraints the client faced.", required: true },
  { key: "scopeOfWork", label: "Scope of work", hint: "What Saraswati Technologies was engaged to do.", required: false },
  { key: "solution", label: "Solution", hint: "How the environment was delivered or supported.", required: true },
  { key: "outcome", label: "Outcome", hint: "Only verifiable results. Do not estimate or invent figures.", required: false },
]

export function CaseStudyEditor({ initial, meta, media: initialMedia, revisions, seo, permissions }: CaseStudyEditorProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<CaseStudyData>(initial)
  const [media, setMedia] = React.useState(initialMedia)
  const [tab, setTab] = React.useState<"content" | "seo" | "history">("content")
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const isNew = !meta.id
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)
  const set = <K extends keyof CaseStudyData>(key: K) => (value: CaseStudyData[K]) => setValues((current) => ({ ...current, [key]: value }))
  const remember = (asset: MediaSummary | null) => asset && setMedia((current) => ({ ...current, [asset.id]: asset }))
  const parsed = caseStudyInputSchema.safeParse(values)
  const missing = parsed.success ? [...new Set(Object.values(caseStudyRequiredErrors(parsed.data)).flat())] : []
  const canEdit = isNew ? true : permissions.edit

  const save = () =>
    isNew
      ? void run(() => createCaseStudyAction(values), { refresh: false, onSuccess: (data) => data && router.replace(`/admin/case-studies/${data.id}`) })
      : void run(() => updateCaseStudyAction({ id: meta.id, data: values, expectedUpdatedAt: meta.updatedAt ?? undefined }))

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
            <Panel title="Overview">
              <div className="grid gap-5">
                <TextField
                  label="Title"
                  value={values.title}
                  onValueChange={(title) => setValues((current) => ({ ...current, title, slug: isNew && (current.slug === "" || current.slug === slugify(current.title)) ? slugify(title) : current.slug }))}
                  maxLength={180}
                  required
                  error={fieldErrors.title?.[0]}
                />
                <SlugField prefix="/case-studies/" value={values.slug} onChange={set("slug")} title={values.title} error={fieldErrors.slug?.[0]} publishedSlug={meta.publishedSlug} />
                <TextField label="Industry" value={values.industry} onValueChange={set("industry")} maxLength={120} requiredToPublish error={fieldErrors.industry?.[0]} />
                <TextAreaField label="Brief" value={values.brief} onValueChange={set("brief")} maxLength={600} showCounter rows={3} requiredToPublish error={fieldErrors.brief?.[0]} hint="One or two sentences shown on the case studies listing." />
              </div>
            </Panel>

            <Panel title="Client" description="A client is only named publicly when they have approved it.">
              <div className="grid gap-5">
                <TextField label="Client or organisation name" value={values.clientName} onValueChange={set("clientName")} maxLength={160} hint="Optional. Leave empty to publish anonymously." />
                <SwitchField
                  label="The client approved being named publicly"
                  description="Required when a client name is entered. Without it the name is withheld from the public page."
                  checked={values.clientDisplayApproved}
                  onCheckedChange={set("clientDisplayApproved")}
                  error={fieldErrors.clientDisplayApproved?.[0]}
                />
              </div>
            </Panel>

            <Panel title="Story" description="Plain text. Separate paragraphs with a blank line.">
              <div className="grid gap-5">
                {NARRATIVE.map((item) => (
                  <TextAreaField
                    key={item.key}
                    label={item.label}
                    value={values[item.key]}
                    onValueChange={set(item.key)}
                    maxLength={4000}
                    rows={5}
                    hint={item.hint}
                    requiredToPublish={item.required}
                    error={fieldErrors[item.key]?.[0]}
                  />
                ))}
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
                  category="case_studies"
                  requiredToPublish
                  canUpload={permissions.uploadMedia}
                  error={fieldErrors.coverImageId?.[0]}
                />
                <Repeater
                  label="Gallery"
                  itemLabel="Image"
                  items={values.gallery}
                  max={16}
                  onChange={set("gallery")}
                  create={() => ({ mediaId: "", caption: "" })}
                  hint="Every image needs alt text in the Media Library before publishing."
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
                        category="case_studies"
                        canUpload={permissions.uploadMedia}
                        error={fieldErrors[`gallery.${index}.mediaId`]?.[0]}
                      />
                      <TextField label="Caption" value={item.caption} onValueChange={(caption) => update({ caption })} maxLength={200} />
                    </>
                  )}
                />
              </div>
            </Panel>

            <Panel title="Supporting links" description="Optional links to related material (site paths or https:// addresses).">
              <Repeater
                label="Links"
                itemLabel="Link"
                items={values.supportingLinks}
                max={6}
                onChange={set("supportingLinks")}
                create={() => ({ label: "", url: "" })}
                render={(item, update, index) => (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label="Label" value={item.label} onValueChange={(label) => update({ label })} maxLength={80} error={fieldErrors[`supportingLinks.${index}.label`]?.[0]} />
                    <TextField label="URL" value={item.url} onValueChange={(url) => update({ url })} maxLength={500} error={fieldErrors[`supportingLinks.${index}.url`]?.[0]} />
                  </div>
                )}
              />
            </Panel>
          </fieldset>
        )}
        {tab === "seo" && seo && meta.id && (
          <SeoForm
            target={{ type: "case_study", key: meta.id, route: `/case-studies/${meta.publishedSlug ?? values.slug}`, important: false }}
            initial={seo.values}
            ogImage={seo.ogImage}
            defaults={{ title: values.title, description: values.brief }}
            siteOrigin={seo.siteOrigin}
            canEdit={permissions.seo}
          />
        )}
        {tab === "history" && meta.id && (
          <RevisionList revisions={revisions} canRestore={permissions.edit} pending={pending} onRestore={(revisionId) => void run(() => restoreCaseStudyRevisionAction({ id: meta.id, revisionId }))} />
        )}
      </div>
      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <PublishPanel
          entityLabel="case study"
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
          liveHref={meta.publishedSlug ? `/case-studies/${meta.publishedSlug}` : null}
          previewHref={meta.id ? `/api/preview?path=${encodeURIComponent(`/case-studies/${initial.slug}`)}` : null}
          deleteConfirmText={meta.status === "published" ? initial.slug : undefined}
          requiredHints={missing}
          onSave={save}
          onPublish={() => void run(() => publishCaseStudyAction({ id: meta.id, data: dirty ? values : undefined, expectedUpdatedAt: meta.updatedAt ?? undefined }))}
          onUnpublish={() => void run(() => unpublishCaseStudyAction({ id: meta.id }))}
          onDelete={() => void run(() => deleteCaseStudyAction({ id: meta.id }), { refresh: false, onSuccess: () => router.replace("/admin/case-studies") })}
        />
      </aside>
    </div>
  )
}
