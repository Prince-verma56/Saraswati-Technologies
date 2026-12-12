"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, ExternalLink, Info } from "lucide-react"
import {
  archiveSoftwarePackageAction,
  createSoftwarePackageAction,
  deleteSoftwarePackageAction,
  publishSoftwarePackageAction,
  restoreSoftwarePackageRevisionAction,
  unpublishSoftwarePackageAction,
  updateSoftwarePackageAction,
} from "@/app/admin/_actions/downloads"
import {
  softwarePackageInputSchema,
  softwarePackageRequiredErrors,
  type DownloadCategorySummary,
  type SoftwarePackageData,
} from "@/lib/admin/validation/downloads"
import { slugify } from "@/lib/admin/validation/editorial"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { driveFileViewUrl, driveFolderUrl } from "@/lib/downloads/drive"
import { DOWNLOAD_PLATFORMS, PLATFORM_LABELS, RESOURCE_VISIBILITIES, VISIBILITY_DESCRIPTIONS, VISIBILITY_LABELS, formatFileSize } from "@/lib/downloads/format"
import { Button } from "@/components/ui/button"
import { EditorTabs } from "../editorial/editor-tabs"
import { PublishPanel, RevisionList, useUnsavedChangesWarning, type RevisionItem } from "../editorial/publish-panel"
import { SlugField } from "../editorial/slug-field"
import { FormError, SelectField, TextAreaField, TextField } from "../ui/fields"
import { StringListEditor } from "../ui/list-editors"
import { MediaPicker } from "../ui/media-picker"
import { Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"
import { PackagePreview } from "./package-preview"

/**
 * The software package editor.
 *
 * ## Why the size is entered in bytes and shown in MB
 *
 * A card that says "559.4 MB" and a Drive page that says something else is
 * the kind of small disagreement that makes a whole page look untrustworthy.
 * Drive reports bytes; the field takes bytes, and converts live underneath so
 * the administrator can see that 586596001 is the number they meant.
 *
 * ## Why the version field carries a warning rather than a default
 *
 * Every instinct of a form is to help by filling something in. Here that
 * would be inventing a fact about somebody's software. The field is optional,
 * and the hint says what happens if it is left empty — the row is omitted
 * from the card — rather than nudging towards a made-up number.
 */

export interface PackageEditorProps {
  initial: SoftwarePackageData
  meta: {
    id: string | null
    status: string
    publishedSlug: string | null
    publishedAt: string | null
    updatedAt: string | null
    updatedByName: string | null
    hasUnpublishedChanges: boolean
  }
  categories: DownloadCategorySummary[]
  media: Record<string, MediaSummary>
  revisions: RevisionItem[]
  releases: {
    id: string
    version: string
    fileFormat: string
    fileName: string
    fileSizeBytes: number
    releaseDate: string | null
    releaseNotes: string
    publishedAt: string
    supersededAt: string | null
  }[]
  permissions: { edit: boolean; publish: boolean; delete: boolean; uploadMedia: boolean }
}

/** `datetime-local` wants `YYYY-MM-DDTHH:mm` in local time; the model holds ISO. */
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

export function PackageEditor({ initial, meta, categories, media: initialMedia, revisions, releases, permissions }: PackageEditorProps) {
  const router = useRouter()
  const [values, setValues] = React.useState<SoftwarePackageData>(initial)
  const [media, setMedia] = React.useState(initialMedia)
  const [tab, setTab] = React.useState<"details" | "preview" | "releases" | "history">("details")
  const { run, pending, fieldErrors, formError } = useAdminAction()

  const isNew = !meta.id
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  useUnsavedChangesWarning(dirty)

  const set = <K extends keyof SoftwarePackageData>(key: K) => (value: SoftwarePackageData[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const parsed = softwarePackageInputSchema.safeParse(values)
  const missing = parsed.success ? [...new Set(Object.values(softwarePackageRequiredErrors(parsed.data)).flat())] : []
  const canEdit = isNew ? true : permissions.edit

  const save = () =>
    isNew
      ? void run(() => createSoftwarePackageAction(values), {
          refresh: false,
          onSuccess: (data) => data && router.replace(`/admin/downloads/${data.id}`),
        })
      : void run(() => updateSoftwarePackageAction({ id: meta.id, data: values, expectedUpdatedAt: meta.updatedAt ?? undefined }))

  // The stored value is an identifier; what the administrator pasted is gone.
  // Showing the built URL back confirms it resolved to what they expected.
  const fileLink = values.driveFileId ? driveFileViewUrl(values.driveFileId) : ""
  const folderLink = values.driveFolderId ? driveFolderUrl(values.driveFolderId) : ""
  const restrictedOnDrive = values.visibility !== "public" && Boolean(values.driveFileId)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <EditorTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "details", label: "Package" },
            { value: "preview", label: "Public preview" },
            { value: "releases", label: "Version history", disabled: isNew },
            { value: "history", label: "Revisions", disabled: isNew },
          ]}
        />

        {tab === "details" && (
          <fieldset disabled={!canEdit || pending} className="space-y-6">
            <FormError message={formError} />

            <Panel title="Identity" description="What the package is called on the public download centre.">
              <div className="grid gap-5">
                <TextField
                  label="Package name"
                  value={values.name}
                  onValueChange={(name) =>
                    setValues((current) => ({
                      ...current,
                      name,
                      slug: isNew && (current.slug === "" || current.slug === slugify(current.name)) ? slugify(name) : current.slug,
                    }))
                  }
                  maxLength={160}
                  required
                  error={fieldErrors.name?.[0]}
                />
                <SlugField prefix="/downloads#" value={values.slug} onChange={set("slug")} title={values.name} error={fieldErrors.slug?.[0]} publishedSlug={meta.publishedSlug} />
                <TextAreaField
                  label="Short description"
                  value={values.summary}
                  onValueChange={set("summary")}
                  maxLength={400}
                  showCounter
                  rows={2}
                  requiredToPublish
                  hint="One or two sentences on the card. Describe what the package is, not what it is like."
                  error={fieldErrors.summary?.[0]}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField
                    label="Operating system"
                    value={values.platform}
                    onValueChange={(value) => set("platform")(value as SoftwarePackageData["platform"])}
                    options={DOWNLOAD_PLATFORMS.map((value) => ({ value, label: PLATFORM_LABELS[value] }))}
                    error={fieldErrors.platform?.[0]}
                  />
                  <SelectField
                    label="Category"
                    value={values.categoryId ?? ""}
                    onValueChange={(value) => set("categoryId")(value || null)}
                    options={categories.map((category) => ({ value: category.id, label: category.label }))}
                    placeholder="No category"
                    hint="A category only appears on the public filters once something published is filed under it."
                  />
                </div>
                <TextAreaField
                  label="Full description"
                  value={values.description}
                  onValueChange={set("description")}
                  maxLength={6000}
                  rows={4}
                  hint="Optional. Shown where there is room for more than the card summary."
                />
              </div>
            </Panel>

            <Panel
              title="The file"
              description="Verified facts about the actual file. Anything left empty is omitted from the card rather than guessed at."
            >
              <div className="grid gap-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="Exact filename"
                    value={values.fileName}
                    onValueChange={set("fileName")}
                    maxLength={200}
                    requiredToPublish
                    hint="As it appears on the host. Shown in the download confirmation."
                    error={fieldErrors.fileName?.[0]}
                  />
                  <TextField
                    label="File format"
                    value={values.fileFormat}
                    onValueChange={set("fileFormat")}
                    maxLength={16}
                    requiredToPublish
                    placeholder="ZIP"
                    hint="ZIP, RAR, EXE, DMG …"
                    error={fieldErrors.fileFormat?.[0]}
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="File size in bytes"
                    value={values.fileSizeBytes ? String(values.fileSizeBytes) : ""}
                    onValueChange={(value) => set("fileSizeBytes")(Math.max(0, Math.floor(Number(value.replace(/[^\d]/g, "")) || 0)))}
                    inputMode="numeric"
                    requiredToPublish
                    hint={values.fileSizeBytes > 0 ? `Shown on the card as ${formatFileSize(values.fileSizeBytes)}` : "Copy the byte count from the host, not a rounded figure."}
                    error={fieldErrors.fileSizeBytes?.[0]}
                  />
                  <TextField
                    label="Version"
                    value={values.version}
                    onValueChange={set("version")}
                    maxLength={60}
                    hint="Optional. Leave empty unless the business publishes a version — the row is simply omitted."
                    error={fieldErrors.version?.[0]}
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    label="Release date"
                    type="date"
                    value={values.releaseDate ?? ""}
                    onValueChange={(value) => set("releaseDate")(value || null)}
                    hint="Optional. The software's own release date."
                    error={fieldErrors.releaseDate?.[0]}
                  />
                  <TextField
                    label="File last updated"
                    type="datetime-local"
                    value={toLocalInput(values.fileUpdatedAt)}
                    onValueChange={(value) => set("fileUpdatedAt")(fromLocalInput(value))}
                    hint="Taken from the host's own metadata. Shown when there is no release date."
                  />
                </div>
              </div>
            </Panel>

            <Panel
              title="Download links"
              description="Paste the links from Google Drive. Only the identifier inside each one is stored, and every address the site shows is rebuilt from it."
            >
              <div className="grid gap-5">
                <TextField
                  label="Individual file link"
                  value={values.driveFileId}
                  onValueChange={set("driveFileId")}
                  maxLength={500}
                  requiredToPublish
                  placeholder="https://drive.google.com/file/d/…/view"
                  hint={
                    fileLink ? (
                      <span className="inline-flex items-center gap-1.5">
                        Resolves to{" "}
                        <a href={fileLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                          {fileLink} <ExternalLink aria-hidden="true" className="inline size-3" />
                        </a>
                      </span>
                    ) : (
                      "Open the file in Drive, choose Share, and copy its own link. A folder link will be refused."
                    )
                  }
                  error={fieldErrors.driveFileId?.[0]}
                />
                <TextField
                  label="Shared folder link (fallback)"
                  value={values.driveFolderId}
                  onValueChange={set("driveFolderId")}
                  maxLength={500}
                  placeholder="https://drive.google.com/drive/folders/…"
                  hint={
                    folderLink ? (
                      <span className="inline-flex items-center gap-1.5">
                        Offered when the individual file will not resolve:{" "}
                        <a href={folderLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                          open the folder <ExternalLink aria-hidden="true" className="inline size-3" />
                        </a>
                      </span>
                    ) : (
                      "Optional but recommended: shown to visitors when an individual file link stops working."
                    )
                  }
                  error={fieldErrors.driveFolderId?.[0]}
                />

                <p className="flex items-start gap-2 rounded-lg border border-[#cfe0ff] bg-[#f3f7ff] px-3 py-2.5 text-[12.5px] leading-relaxed text-deep-blue">
                  <Info aria-hidden="true" className="mt-px size-4 shrink-0" />
                  <span>
                    Check in Drive that the file is shared with <strong className="font-semibold">Anyone with the link</strong>. Without it,
                    visitors reach a Google request-access screen instead of a download. The visitor never sees a Drive page otherwise —
                    the transfer starts on our own page — but the <strong className="font-semibold">filename they receive is the file&rsquo;s
                    name in Drive</strong>, so rename it there if it should read differently, and match this form to it.
                  </span>
                </p>
              </div>
            </Panel>

            <Panel title="Requirements & notes" description="Only what has been verified. An empty list is omitted from the card.">
              <div className="grid gap-5">
                <StringListEditor
                  label="System requirements"
                  itemLabel="Requirement"
                  items={values.systemRequirements}
                  onChange={set("systemRequirements")}
                  max={16}
                  maxLength={200}
                  placeholder="Windows 10 (64-bit) or later"
                  hint="Leave empty unless the business has confirmed them. Do not estimate."
                  error={fieldErrors.systemRequirements?.[0]}
                />
                <TextAreaField
                  label="Release notes"
                  value={values.releaseNotes}
                  onValueChange={set("releaseNotes")}
                  maxLength={4000}
                  rows={4}
                  hint="What changed in this version. Kept with the version history when a new build supersedes it."
                />
                <TextAreaField
                  label="Installation notes"
                  value={values.installationNotes}
                  onValueChange={set("installationNotes")}
                  maxLength={4000}
                  rows={3}
                  hint="Short, practical notes. Long procedures belong in an installation guide."
                />
              </div>
            </Panel>

            <Panel title="Appearance & access">
              <div className="grid gap-5">
                <MediaPicker
                  label="Package icon"
                  value={values.iconImageId}
                  media={values.iconImageId ? media[values.iconImageId] ?? null : null}
                  onChange={(id, asset) => {
                    if (asset) setMedia((current) => ({ ...current, [asset.id]: asset }))
                    set("iconImageId")(id)
                  }}
                  category="general"
                  canUpload={permissions.uploadMedia}
                  error={fieldErrors.iconImageId?.[0]}
                />
                <SelectField
                  label="Who can download this"
                  value={values.visibility}
                  onValueChange={(value) => set("visibility")(value as SoftwarePackageData["visibility"])}
                  options={RESOURCE_VISIBILITIES.map((value) => ({ value, label: VISIBILITY_LABELS[value] }))}
                  hint={VISIBILITY_DESCRIPTIONS[values.visibility]}
                  error={fieldErrors.visibility?.[0]}
                />
                {restrictedOnDrive && (
                  /* Said plainly, because the opposite belief is the dangerous one. */
                  <p className="flex items-start gap-2 rounded-lg border border-[#f3dfb8] bg-[#fffaf0] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#7a4a00]">
                    <AlertTriangle aria-hidden="true" className="mt-px size-4 shrink-0" />
                    <span>
                      This restricts <strong className="font-semibold">who is given the link</strong>, not who can use it. The file still
                      sits on Google Drive under &ldquo;anyone with the link&rdquo;, so a customer who forwards the address has shared the
                      download. For a genuinely private file, restrict it in Drive as well.
                    </span>
                  </p>
                )}
                <TextField
                  label="Publish from"
                  type="datetime-local"
                  value={toLocalInput(values.publishFrom)}
                  onValueChange={(value) => set("publishFrom")(fromLocalInput(value))}
                  hint="Optional. Publish now and the package stays hidden until this moment, then appears within fifteen minutes."
                />
              </div>
            </Panel>
          </fieldset>
        )}

        {tab === "preview" && (
          <Panel
            title="Public preview"
            description="Exactly the card a visitor sees, rendered from what is in the form right now — including anything not yet saved."
            bodyClassName="bg-[#f7f9ff] p-6"
          >
            <PackagePreview values={values} categories={categories} icon={values.iconImageId ? media[values.iconImageId] ?? null : null} />
          </Panel>
        )}

        {tab === "releases" && (
          <Panel title="Version history" description="A row is added each time the package is published with a different version, file or size.">
            {releases.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No release has been published yet.</p>
            ) : (
              <ul className="divide-y divide-[#edf1f7]">
                {releases.map((release) => (
                  <li key={release.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-ink">
                        {release.version || "No version stated"}
                        {!release.supersededAt && <span className="ml-2 text-[11.5px] font-bold uppercase tracking-[0.09em] text-[#0f7a4a]">Current</span>}
                      </p>
                      <p className="font-mono text-[11.5px] text-muted-foreground">
                        {release.fileName || "—"} · {release.fileFormat || "—"} · {formatFileSize(release.fileSizeBytes) || "size not stated"}
                      </p>
                      {release.releaseNotes && <p className="mt-1 max-w-prose text-[12.5px] leading-relaxed text-body">{release.releaseNotes}</p>}
                    </div>
                    <p className="text-[12px] text-muted-foreground">
                      {new Date(release.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {tab === "history" && meta.id && (
          <RevisionList
            revisions={revisions}
            canRestore={permissions.edit}
            pending={pending}
            onRestore={(revisionId) => void run(() => restoreSoftwarePackageRevisionAction({ id: meta.id, revisionId }))}
          />
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <PublishPanel
          entityLabel="software package"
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
          liveHref={meta.status === "published" ? "/downloads" : null}
          deleteConfirmText={meta.status === "published" ? initial.slug : undefined}
          requiredHints={missing}
          onSave={save}
          onPublish={() =>
            void run(() =>
              publishSoftwarePackageAction({ id: meta.id, data: dirty ? values : undefined, expectedUpdatedAt: meta.updatedAt ?? undefined })
            )
          }
          onUnpublish={() => void run(() => unpublishSoftwarePackageAction({ id: meta.id }))}
          onDelete={() => void run(() => deleteSoftwarePackageAction({ id: meta.id }), { refresh: false, onSuccess: () => router.replace("/admin/downloads") })}
          extraActions={
            !isNew && permissions.publish && meta.status !== "archived" ? (
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-lg"
                disabled={pending}
                onClick={() => void run(() => archiveSoftwarePackageAction({ id: meta.id }))}
              >
                Archive this build
              </Button>
            ) : null
          }
        />
      </aside>
    </div>
  )
}
