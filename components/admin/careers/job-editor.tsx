"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Archive, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createJobAction, deleteJobAction, publishJobAction, transitionJobAction, updateJobAction } from "@/app/admin/_actions/careers"
import { EMPLOYMENT_TYPE_LABELS, EMPLOYMENT_TYPES, jobInputSchema, jobRequiredErrors, slugify, type JobData } from "@/lib/admin/validation/editorial"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { PublishPanel, useUnsavedChangesWarning } from "../editorial/publish-panel"
import { SlugField } from "../editorial/slug-field"
import { FormError, SelectField, TextAreaField, TextField } from "../ui/fields"
import { StringListEditor } from "../ui/list-editors"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

export interface JobEditorProps {
  initial: JobData
  meta: { id: string | null; status: string; publishedSlug: string | null; publishedAt: string | null; updatedAt: string | null; updatedByName: string | null; hasUnpublishedChanges: boolean }
  permissions: { edit: boolean; publish: boolean; delete: boolean }
  today: string
}

export function JobEditor({ initial, meta, permissions, today }: JobEditorProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<JobData>(initial)
  const [confirm, setConfirm] = React.useState<null | "close" | "archive">(null)
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const isNew = !meta.id
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)
  const set = <K extends keyof JobData>(key: K) => (value: JobData[K]) => setValues((current) => ({ ...current, [key]: value }))
  const parsed = jobInputSchema.safeParse(values)
  const missing = parsed.success ? [...new Set(Object.values(jobRequiredErrors(parsed.data, today)).flat())] : []
  const canEdit = isNew ? true : permissions.edit
  const closed = meta.status === "closed"

  const save = () =>
    isNew
      ? void run(() => createJobAction(values), { refresh: false, onSuccess: (data) => data && router.replace(`/admin/careers/${data.id}`) })
      : void run(() => updateJobAction({ id: meta.id, data: values, expectedUpdatedAt: meta.updatedAt ?? undefined }))

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-6">
        <FormError message={formError} />
        <Panel title="Position">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              className="sm:col-span-2"
              label="Job title"
              value={values.title}
              onValueChange={(title) => setValues((current) => ({ ...current, title, slug: isNew && (current.slug === "" || current.slug === slugify(current.title)) ? slugify(title) : current.slug }))}
              maxLength={160}
              required
              error={fieldErrors.title?.[0]}
            />
            <div className="sm:col-span-2">
              <SlugField prefix="/careers/" value={values.slug} onChange={set("slug")} title={values.title} error={fieldErrors.slug?.[0]} />
            </div>
            <TextField label="Department" value={values.department} onValueChange={set("department")} maxLength={120} error={fieldErrors.department?.[0]} />
            <TextField label="Location" value={values.location} onValueChange={set("location")} maxLength={160} requiredToPublish error={fieldErrors.location?.[0]} />
            <SelectField
              label="Employment type"
              value={values.employmentType}
              onValueChange={(value) => set("employmentType")(value as JobData["employmentType"])}
              options={EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }))}
            />
            <TextField label="Experience required" value={values.experience} onValueChange={set("experience")} maxLength={160} placeholder="e.g. 3+ years of SAP Basis administration" />
            <TextField
              label="Application deadline"
              type="date"
              value={values.deadline ?? ""}
              min={today}
              onValueChange={(value) => set("deadline")(value || null)}
              error={fieldErrors.deadline?.[0]}
              hint="Optional. The listing disappears from the public site after this date."
            />
          </div>
        </Panel>
        <Panel title="Role description" description="Plain text. Separate paragraphs with a blank line.">
          <div className="grid gap-6">
            <TextAreaField label="Description" value={values.description} onValueChange={set("description")} maxLength={6000} rows={6} requiredToPublish error={fieldErrors.description?.[0]} />
            <StringListEditor label="Responsibilities" itemLabel="Responsibility" items={values.responsibilities} onChange={set("responsibilities")} max={20} maxLength={300} requiredToPublish error={fieldErrors.responsibilities?.[0]} />
            <StringListEditor label="Required skills" itemLabel="Skill" items={values.requiredSkills} onChange={set("requiredSkills")} max={20} />
            <TextAreaField
              label="How to apply"
              value={values.applicationInstructions}
              onValueChange={set("applicationInstructions")}
              maxLength={2000}
              rows={3}
              requiredToPublish
              error={fieldErrors.applicationInstructions?.[0]}
              hint="E.g. which e-mail address to send a CV to and what to include."
            />
          </div>
        </Panel>
      </fieldset>
      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <PublishPanel
          entityLabel="job listing"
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
          liveHref={meta.status === "published" && meta.publishedSlug ? `/careers/${meta.publishedSlug}` : null}
          previewHref={meta.id ? `/api/preview?path=${encodeURIComponent(`/careers/${initial.slug}`)}` : null}
          requiredHints={missing}
          publishLabel={closed ? "Reopen applications" : undefined}
          onSave={save}
          onPublish={meta.status === "archived" ? undefined : () => void run(() => publishJobAction({ id: meta.id, data: dirty ? values : undefined, expectedUpdatedAt: meta.updatedAt ?? undefined }))}
          onUnpublish={() => void run(() => transitionJobAction({ id: meta.id, transition: "unpublish" }))}
          onDelete={() => void run(() => deleteJobAction({ id: meta.id }), { refresh: false, onSuccess: () => router.replace("/admin/careers") })}
          extraActions={
            permissions.publish && !isNew ? (
              <div className="flex flex-wrap gap-2 border-t border-[#edf1f7] pt-3">
                {meta.status === "published" && (
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => setConfirm("close")}>
                    <Lock className="size-3.5" /> Close applications
                  </Button>
                )}
                {meta.status !== "archived" && (
                  <Button type="button" variant="ghost" size="sm" className="rounded-lg" onClick={() => setConfirm("archive")}>
                    <Archive className="size-3.5" /> Archive
                  </Button>
                )}
              </div>
            ) : null
          }
        />
      </aside>
      <ConfirmDialog
        open={confirm === "close"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Close applications?"
        description="The listing is removed from the open positions list immediately. You can reopen it later."
        confirmLabel="Close applications"
        tone="primary"
        pending={pending}
        onConfirm={() => {
          void run(() => transitionJobAction({ id: meta.id, transition: "close" }))
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "archive"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Archive this listing?"
        description="Archived listings are hidden publicly and kept for reference. Duplicate the content into a new listing to advertise the role again."
        confirmLabel="Archive"
        tone="primary"
        pending={pending}
        onConfirm={() => {
          void run(() => transitionJobAction({ id: meta.id, transition: "archive" }))
          setConfirm(null)
        }}
      />
    </div>
  )
}
