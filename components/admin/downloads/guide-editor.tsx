"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AlertTriangle, ExternalLink, FileCheck2, FileWarning, Loader2, ShieldAlert, Upload } from "lucide-react"
import {
  createInstallationDocumentAction,
  deleteInstallationDocumentAction,
  publishInstallationDocumentAction,
  unpublishInstallationDocumentAction,
  updateInstallationDocumentAction,
} from "@/app/admin/_actions/downloads"
import {
  installationDocumentInputSchema,
  installationDocumentRequiredErrors,
  type DownloadCategorySummary,
  type InstallationDocumentData,
} from "@/lib/admin/validation/downloads"
import { slugify } from "@/lib/admin/validation/editorial"
import { driveFileViewUrl } from "@/lib/downloads/drive"
import {
  DOWNLOAD_PLATFORMS,
  PLATFORM_LABELS,
  RESOURCE_VISIBILITIES,
  VISIBILITY_DESCRIPTIONS,
  VISIBILITY_LABELS,
  formatFileSize,
  type DownloadPlatform,
} from "@/lib/downloads/format"
import { Button } from "@/components/ui/button"
import { EditorTabs } from "../editorial/editor-tabs"
import { PublishPanel, useUnsavedChangesWarning } from "../editorial/publish-panel"
import { SlugField } from "../editorial/slug-field"
import { FormError, SelectField, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"
import { GuidePreview } from "./guide-preview"

/**
 * The installation-guide editor.
 *
 * ## The confirmation is the point of this screen
 *
 * A remote-desktop login guide is written for one customer and tends to
 * contain that customer's host name, user name and — in a screenshot of a
 * login box — sometimes their password. Publishing one publicly is not a
 * mistake that can be undone by unpublishing it an hour later.
 *
 * So the file cannot be published outside the panel until an administrator
 * records that they opened the whole document and found none of that. The
 * confirmation is stamped with who and when; uploading a new file clears it,
 * because the statement was about bytes that are no longer the ones on offer.
 * The editor shows what the upload actually contains — page count, and any
 * active construct found in the file — so the statement is informed rather
 * than reflexive.
 */

export interface GuideEditorProps {
  initial: InstallationDocumentData
  meta: {
    id: string | null
    status: string
    publishedSlug: string | null
    publishedAt: string | null
    updatedAt: string | null
    updatedByName: string | null
    hasUnpublishedChanges: boolean
    /** The stored file, when one has been uploaded. */
    file: { fileName: string; sizeBytes: number; pageCount: number | null; version: number; path: string } | null
    reviewedAt: string | null
    reviewedByName: string | null
  }
  categories: DownloadCategorySummary[]
  packages: { id: string; name: string; platform: DownloadPlatform }[]
  permissions: { edit: boolean; publish: boolean; delete: boolean }
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function GuideEditor({ initial, meta, categories, packages, permissions }: GuideEditorProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<InstallationDocumentData>(initial)
  const [tab, setTab] = React.useState<"details" | "file" | "preview">("details")
  const [uploading, setUploading] = React.useState(false)
  const [advisories, setAdvisories] = React.useState<string[]>([])
  const { run, pending, fieldErrors, formError } = useAdminAction()
  const fileInput = React.useRef<HTMLInputElement>(null)

  const isNew = !meta.id
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)

  const set = <K extends keyof InstallationDocumentData>(key: K) => (value: InstallationDocumentData[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const parsed = installationDocumentInputSchema.safeParse(values)
  const missing = parsed.success ? [...new Set(Object.values(installationDocumentRequiredErrors(parsed.data)).flat())] : []
  const needsFile = values.source === "upload" && !meta.file
  const hints = [...missing, ...(needsFile ? ["Upload the PDF before publishing."] : [])]
  const canEdit = isNew ? true : permissions.edit

  const save = () =>
    isNew
      ? void run(() => createInstallationDocumentAction(values), {
          refresh: false,
          onSuccess: (data) => data && router.replace(`/admin/downloads/guides/${data.id}`),
        })
      : void run(() => updateInstallationDocumentAction({ id: meta.id, data: values, expectedUpdatedAt: meta.updatedAt ?? undefined }))

  const upload = async (file: File) => {
    if (!meta.id) return
    setUploading(true)
    setAdvisories([])
    try {
      const body = new FormData()
      body.append("file", file)
      const response = await fetch(`/api/admin/downloads/document?id=${encodeURIComponent(meta.id)}`, { method: "POST", body })
      const data = (await response.json()) as { error?: string; pageCount?: number; advisories?: string[] }
      if (!response.ok) {
        toast.error(data.error ?? "The upload failed.")
        return
      }
      setAdvisories(data.advisories ?? [])
      // Uploading clears the confirmation server-side; mirror that here so the
      // switch does not show a tick the database no longer holds.
      setValues((current) => ({ ...current, securityReviewed: false, pageCount: data.pageCount ?? current.pageCount }))
      toast.success(`Uploaded — ${data.pageCount ?? "?"} pages. Review it before publishing.`)
      router.refresh()
    } catch {
      toast.error("The upload could not be sent. Check your connection and try again.")
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ""
    }
  }

  const driveLink = values.driveFileId ? driveFileViewUrl(values.driveFileId) : ""
  const togglePlatform = (platform: DownloadPlatform) =>
    set("platforms")(values.platforms.includes(platform) ? values.platforms.filter((value) => value !== platform) : [...values.platforms, platform])
  const togglePackage = (id: string) =>
    set("packageIds")(values.packageIds.includes(id) ? values.packageIds.filter((value) => value !== id) : [...values.packageIds, id])

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <EditorTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "details", label: "Guide" },
            { value: "file", label: "Document & access", disabled: isNew },
            { value: "preview", label: "Public preview" },
          ]}
        />

        {tab === "details" && (
          <fieldset disabled={!canEdit || pending} className="space-y-6">
            <FormError message={formError} />

            <Panel title="Identity">
              <div className="grid gap-5">
                <TextField
                  label="Guide title"
                  value={values.title}
                  onValueChange={(title) =>
                    setValues((current) => ({
                      ...current,
                      title,
                      slug: isNew && (current.slug === "" || current.slug === slugify(current.title)) ? slugify(title) : current.slug,
                    }))
                  }
                  maxLength={180}
                  required
                  error={fieldErrors.title?.[0]}
                />
                <SlugField prefix="/downloads#guide-" value={values.slug} onChange={set("slug")} title={values.title} error={fieldErrors.slug?.[0]} publishedSlug={meta.publishedSlug} />
                <TextAreaField
                  label="Description"
                  value={values.description}
                  onValueChange={set("description")}
                  maxLength={4000}
                  rows={3}
                  requiredToPublish
                  hint="What the guide covers, in a sentence or two."
                  error={fieldErrors.description?.[0]}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField
                    label="Category"
                    value={values.categoryId ?? ""}
                    onValueChange={(value) => set("categoryId")(value || null)}
                    options={categories.map((category) => ({ value: category.id, label: category.label }))}
                    placeholder="No category"
                  />
                  <TextField
                    label="Document date"
                    type="date"
                    value={values.documentUpdatedAt ?? ""}
                    onValueChange={(value) => set("documentUpdatedAt")(value || null)}
                    hint="Optional. The date printed on the document itself."
                  />
                </div>
              </div>
            </Panel>

            <Panel title="Applies to" description="Shown as badges on the card, and used by the operating-system filter.">
              <div className="grid gap-5">
                <fieldset>
                  <legend className="text-[13px] font-semibold text-ink">Operating systems</legend>
                  <p className="mt-0.5 text-[12.5px] text-muted-foreground">Leave all unticked if the guide applies to any system.</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {DOWNLOAD_PLATFORMS.map((platform) => (
                      <Toggle key={platform} active={values.platforms.includes(platform)} onClick={() => togglePlatform(platform)}>
                        {PLATFORM_LABELS[platform]}
                      </Toggle>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-[13px] font-semibold text-ink">Software packages</legend>
                  <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                    A linked package shows an &ldquo;Installation guide&rdquo; link straight to this document.
                  </p>
                  {packages.length === 0 ? (
                    <p className="mt-2 text-[12.5px] text-muted-foreground">No software packages exist yet.</p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {packages.map((entry) => (
                        <Toggle key={entry.id} active={values.packageIds.includes(entry.id)} onClick={() => togglePackage(entry.id)}>
                          {entry.name}
                          <span className="text-[11px] opacity-70">{PLATFORM_LABELS[entry.platform]}</span>
                        </Toggle>
                      ))}
                    </div>
                  )}
                </fieldset>
              </div>
            </Panel>
          </fieldset>
        )}

        {tab === "file" && meta.id && (
          <fieldset disabled={!canEdit || pending} className="space-y-6">
            <FormError message={formError} />

            <Panel title="Where the PDF lives">
              <div className="grid gap-5">
                <SelectField
                  label="Source"
                  value={values.source}
                  onValueChange={(value) => set("source")(value as InstallationDocumentData["source"])}
                  options={[
                    { value: "upload", label: "Uploaded here — served with the access check applied" },
                    { value: "drive", label: "Google Drive link — served by Drive, public only" },
                  ]}
                  hint={
                    values.source === "upload"
                      ? "The file is stored in this application's media storage and every request re-checks who is asking."
                      : "Drive serves the file to anyone holding the link, so a Drive-hosted guide can only be published publicly."
                  }
                  error={fieldErrors.source?.[0]}
                />

                {values.source === "drive" ? (
                  <TextField
                    label="Google Drive link"
                    value={values.driveFileId}
                    onValueChange={set("driveFileId")}
                    maxLength={500}
                    requiredToPublish
                    placeholder="https://drive.google.com/file/d/…/view"
                    hint={
                      driveLink ? (
                        <span className="inline-flex items-center gap-1.5">
                          Resolves to{" "}
                          <a href={driveLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                            {driveLink} <ExternalLink aria-hidden="true" className="inline size-3" />
                          </a>
                        </span>
                      ) : (
                        "Paste the individual file's share link. Drive's own viewer is embedded in the card."
                      )
                    }
                    error={fieldErrors.driveFileId?.[0]}
                  />
                ) : (
                  <div className="space-y-3">
                    {meta.file ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cfe0ff] bg-[#f3f7ff] px-4 py-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-deep-blue">
                            <FileCheck2 aria-hidden="true" className="size-4" />
                            <span className="truncate">{meta.file.fileName}</span>
                          </p>
                          <p className="mt-0.5 text-[12px] text-muted-foreground">
                            {meta.file.pageCount ? `${meta.file.pageCount} pages · ` : ""}
                            {formatFileSize(meta.file.sizeBytes)} · version {meta.file.version}
                          </p>
                        </div>
                        <Button type="button" variant="outline" size="sm" className="rounded-lg" render={<a href={meta.file.path} target="_blank" rel="noopener noreferrer" />}>
                          Open the stored file
                        </Button>
                      </div>
                    ) : (
                      <p className="flex items-start gap-2 rounded-xl border border-[#f3dfb8] bg-[#fffaf0] px-4 py-3 text-[12.5px] leading-relaxed text-[#7a4a00]">
                        <FileWarning aria-hidden="true" className="mt-px size-4 shrink-0" />
                        <span>
                          No PDF has been uploaded yet. The guide can be saved and described, but it cannot be published until the actual
                          document is here.
                        </span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={fileInput}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          if (file) void upload(file)
                        }}
                      />
                      <Button type="button" variant="outline" className="rounded-lg" disabled={uploading} onClick={() => fileInput.current?.click()}>
                        {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                        {meta.file ? "Replace the PDF" : "Upload the PDF"}
                      </Button>
                      <p className="text-[12px] text-muted-foreground">PDF only, up to 25 MB. Password-protected files are refused.</p>
                    </div>

                    {advisories.length > 0 && (
                      <div className="rounded-xl border border-[#f3dfb8] bg-[#fffaf0] px-4 py-3 text-[12.5px] leading-relaxed text-[#7a4a00]">
                        <p className="font-semibold">This PDF contains:</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4">
                          {advisories.map((entry) => (
                            <li key={entry}>{entry}</li>
                          ))}
                        </ul>
                        <p className="mt-1.5">
                          None of these stops publication. They are listed so you know what is in the file you are about to vouch for.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <TextField
                  label="Page count"
                  value={values.pageCount ? String(values.pageCount) : ""}
                  onValueChange={(value) => {
                    const parsedCount = Math.floor(Number(value.replace(/[^\d]/g, "")) || 0)
                    set("pageCount")(parsedCount > 0 ? parsedCount : null)
                  }}
                  inputMode="numeric"
                  hint="Read from the file automatically on upload. Enter it by hand only for a Drive-hosted guide, and only if you have counted."
                />
              </div>
            </Panel>

            <Panel title="Access & review" description="Who may read this document, and the record that somebody checked it first.">
              <div className="grid gap-5">
                <SelectField
                  label="Who can read this"
                  value={values.visibility}
                  onValueChange={(value) => set("visibility")(value as InstallationDocumentData["visibility"])}
                  options={RESOURCE_VISIBILITIES.map((value) => ({
                    value,
                    label: VISIBILITY_LABELS[value],
                    disabled: values.source === "drive" && value !== "public",
                  }))}
                  hint={VISIBILITY_DESCRIPTIONS[values.visibility]}
                  error={fieldErrors.visibility?.[0]}
                />

                {values.visibility === "public" && (
                  <p className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/[0.05] px-3 py-2.5 text-[12.5px] leading-relaxed text-destructive">
                    <ShieldAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
                    <span>
                      A public guide is readable by anyone on the internet and by search engines. Setup guides written for one customer
                      routinely name that customer&rsquo;s server, user name and connection details. Read every page before you publish
                      this.
                    </span>
                  </p>
                )}

                <SwitchField
                  label="I have read the whole document and it contains no confidential access details"
                  description="No passwords, tokens, remote-desktop credentials, private host names or another customer's information. Required before this guide leaves the admin panel."
                  checked={values.securityReviewed}
                  onCheckedChange={set("securityReviewed")}
                  error={fieldErrors.securityReviewed?.[0]}
                />

                {meta.reviewedAt && values.securityReviewed && (
                  <p className="text-[12px] text-muted-foreground">
                    Confirmed {new Date(meta.reviewedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    {meta.reviewedByName ? ` by ${meta.reviewedByName}` : ""}. Replacing the file clears this.
                  </p>
                )}

                <TextField
                  label="Review note"
                  value={values.securityReviewNote}
                  onValueChange={set("securityReviewNote")}
                  maxLength={300}
                  hint="Optional. What you checked, or anything a later reviewer should know."
                />

                <TextField
                  label="Publish from"
                  type="datetime-local"
                  value={toLocalInput(values.publishFrom)}
                  onValueChange={(value) => set("publishFrom")(fromLocalInput(value))}
                  hint="Optional. Publish now and the guide stays hidden until this moment."
                />
              </div>
            </Panel>
          </fieldset>
        )}

        {tab === "preview" && (
          <Panel
            title="Public preview"
            description="The card as a visitor sees it, from the values in the form right now."
            bodyClassName="bg-[#f7f9ff] p-6"
          >
            <GuidePreview values={values} categories={categories} file={meta.file} />
          </Panel>
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <PublishPanel
          entityLabel="guide"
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
          liveHref={meta.status === "published" ? "/downloads#guides" : null}
          deleteConfirmText={meta.status === "published" ? initial.slug : undefined}
          requiredHints={hints}
          onSave={save}
          onPublish={() =>
            void run(() =>
              publishInstallationDocumentAction({ id: meta.id, data: dirty ? values : undefined, expectedUpdatedAt: meta.updatedAt ?? undefined })
            )
          }
          onUnpublish={() => void run(() => unpublishInstallationDocumentAction({ id: meta.id }))}
          onDelete={() =>
            void run(() => deleteInstallationDocumentAction({ id: meta.id }), { refresh: false, onSuccess: () => router.replace("/admin/downloads/guides") })
          }
        />

        {!values.securityReviewed && values.visibility !== "internal" && !isNew && (
          <div className="rounded-2xl border border-[#f3dfb8] bg-[#fffaf0] p-4 text-[12.5px] leading-relaxed text-[#7a4a00]">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle aria-hidden="true" className="size-4" /> Not yet reviewed
            </p>
            <p className="mt-1">
              This guide cannot be published outside the admin panel until the confirmation on the <strong>Document &amp; access</strong>{" "}
              tab is ticked.
            </p>
          </div>
        )}
      </aside>
    </div>
  )
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? "inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-white transition-colors"
          : "inline-flex items-center gap-1.5 rounded-full border border-[#dbe2ee] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-[#f3f7ff]"
      }
    >
      {children}
    </button>
  )
}
