"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Copy, ExternalLink, Loader2, RefreshCw, Save, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { deleteMediaAction, updateMediaAction } from "@/app/admin/_actions/media"
import { formatDateTime } from "@/lib/admin/format"
import { formatBytes, MEDIA_CATEGORIES, MEDIA_CATEGORY_LABELS, type MediaCategory, type MediaSummary } from "@/lib/admin/validation/media"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { SelectField, TextAreaField, TextField } from "../ui/fields"
import { UploadPanel } from "../ui/media-picker"
import { Badge } from "../ui/primitives"
import { ACCEPT_ATTRIBUTE, uploadFile } from "../ui/upload"
import { useAdminAction } from "../ui/use-admin-action"

export function MediaUploadButton({ autoOpen }: { autoOpen?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(Boolean(autoOpen))
  return (
    <>
      <Button className="rounded-lg" onClick={() => setOpen(true)}>
        <Upload className="size-4" /> Upload image
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-0 sm:max-w-3xl">
          <DialogHeader className="border-b border-[#edf1f7] px-5 py-4">
            <DialogTitle className="text-base font-semibold text-ink">Upload image</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">Files are checked by content, re-encoded and stripped of metadata such as GPS location.</DialogDescription>
          </DialogHeader>
          <UploadPanel
            defaultCategory="general"
            onUploaded={() => {
              toast.success("Image uploaded.")
              setOpen(false)
              router.refresh()
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

interface Usage {
  entityType: string
  entityId: string
  field: string
  label: string
}

const USAGE_LINKS: Record<string, (id: string) => string> = {
  page: (key) => `/admin/content/${key}`,
  service: (id) => `/admin/services/${id}`,
  case_study: (id) => `/admin/case-studies/${id}`,
  settings: () => "/admin/settings",
  seo: () => "/admin/seo",
}

export function MediaDetailSheet({
  asset,
  usages,
  closeHref,
  permissions,
}: {
  asset: MediaSummary
  usages: Usage[]
  closeHref: string
  permissions: { edit: boolean; delete: boolean }
}) {
  const router = useRouter()
  const [values, setValues] = React.useState({ displayName: asset.displayName, altText: asset.altText, category: asset.category })
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [replacing, setReplacing] = React.useState(false)
  const { run, pending, fieldErrors } = useAdminAction()
  const isStatic = asset.provider === "static"
  const dirty = values.displayName !== asset.displayName || values.altText !== asset.altText || values.category !== asset.category
  const uniqueUsages = Array.from(new Map(usages.map((usage) => [`${usage.entityType}:${usage.entityId}`, usage])).values())

  const close = () => router.push(closeHref, { scroll: false })

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md">
        <div className="relative aspect-[4/3] w-full shrink-0 border-b border-[#edf1f7] bg-[repeating-conic-gradient(#f3f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
          <Image src={asset.url} alt={asset.altText} fill unoptimized className="object-contain p-3" />
        </div>
        <div className="space-y-5 p-5">
          <div>
            <SheetTitle className="break-words text-base font-semibold text-ink">{asset.displayName}</SheetTitle>
            <SheetDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{asset.fileName}</span>
              {isStatic && <Badge tone="violet" dot={false}>Built-in site asset</Badge>}
            </SheetDescription>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[#f6f8fc] p-3 text-[12.5px]">
            <div>
              <dt className="text-muted-foreground">Dimensions</dt>
              <dd className="font-semibold text-ink">{asset.width && asset.height ? `${asset.width} × ${asset.height}` : "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Size</dt>
              <dd className="font-semibold text-ink">{formatBytes(asset.sizeBytes)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Type</dt>
              <dd className="font-semibold text-ink">{asset.mimeType.replace("image/", "").toUpperCase()}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Updated</dt>
              <dd className="font-semibold text-ink">{formatDateTime(asset.updatedAt)}</dd>
            </div>
          </dl>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={async () => {
                await navigator.clipboard.writeText(new URL(asset.url, window.location.origin).toString())
                toast.success("Image URL copied.")
              }}
            >
              <Copy className="size-3.5" /> Copy URL
            </Button>
            <Button type="button" variant="ghost" size="sm" className="rounded-lg" render={<a href={asset.url} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink className="size-3.5" /> Open
            </Button>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void run(() => updateMediaAction({ id: asset.id, ...values }))
            }}
            className="space-y-4"
          >
            <fieldset disabled={!permissions.edit || pending} className="space-y-4">
              <TextField label="Name" value={values.displayName} onValueChange={(displayName) => setValues((current) => ({ ...current, displayName }))} maxLength={200} error={fieldErrors.displayName?.[0]} />
              <TextAreaField
                label="Alt text"
                value={values.altText}
                onValueChange={(altText) => setValues((current) => ({ ...current, altText }))}
                maxLength={300}
                showCounter
                rows={3}
                error={fieldErrors.altText?.[0]}
                hint={values.altText ? "Describe what the image shows." : "Missing: required before content using this image can be published."}
              />
              <SelectField
                label="Category"
                value={values.category}
                onValueChange={(category) => setValues((current) => ({ ...current, category: category as MediaCategory }))}
                options={MEDIA_CATEGORIES.map((value) => ({ value, label: MEDIA_CATEGORY_LABELS[value] }))}
              />
            </fieldset>
            {permissions.edit && (
              <Button type="submit" className="w-full rounded-lg" disabled={pending || !dirty}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save details
              </Button>
            )}
          </form>

          <section aria-labelledby="usage-heading" className="space-y-2">
            <h3 id="usage-heading" className="text-[13px] font-semibold text-ink">
              Used in {uniqueUsages.length} place{uniqueUsages.length === 1 ? "" : "s"}
            </h3>
            {uniqueUsages.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">Not referenced by any content.</p>
            ) : (
              <ul className="divide-y divide-[#edf1f7] rounded-xl border border-[#e8edf5]">
                {uniqueUsages.map((usage) => {
                  const href = USAGE_LINKS[usage.entityType]?.(usage.entityId)
                  return (
                    <li key={`${usage.entityType}:${usage.entityId}`} className="px-3 py-2 text-[12.5px]">
                      {href ? (
                        <Link href={href} className="font-medium text-primary hover:underline">
                          {usage.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{usage.label}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {!isStatic && (permissions.edit || permissions.delete) && (
            <div className="space-y-2 border-t border-[#edf1f7] pt-4">
              {permissions.edit && (
                <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#dbe2ee] px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary">
                  {replacing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Replace file (keeps all references)
                  <input
                    type="file"
                    accept={ACCEPT_ATTRIBUTE}
                    className="sr-only"
                    disabled={replacing}
                    onChange={async (event) => {
                      const file = event.target.files?.[0]
                      if (!file) return
                      setReplacing(true)
                      const result = await uploadFile(file, { replaceId: asset.id })
                      setReplacing(false)
                      if (!result.ok) toast.error(result.error)
                      else {
                        toast.success("File replaced. Pages using it now show the new image.")
                        router.refresh()
                      }
                    }}
                  />
                </label>
              )}
              {permissions.delete && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={uniqueUsages.length > 0}
                    onClick={() => setConfirmDelete(true)}
                    title={uniqueUsages.length > 0 ? "Remove it from the content listed above first" : undefined}
                  >
                    <Trash2 className="size-4" /> Delete image
                  </Button>
                  {uniqueUsages.length > 0 && <p className="text-center text-[11.5px] text-muted-foreground">In use — replace it in the listed content before deleting.</p>}
                </>
              )}
            </div>
          )}
          {isStatic && <p className="rounded-lg bg-[#f4f1ff] px-3 py-2 text-[12px] text-[#4a3fa6]">This file ships with the website code. It cannot be replaced or deleted here; upload a new image and select it in the content instead.</p>}
        </div>
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this image?"
          description="The file is removed from storage. This cannot be undone."
          confirmLabel="Delete image"
          pending={pending}
          onConfirm={() => void run(() => deleteMediaAction({ id: asset.id }), { refresh: false, onSuccess: () => { router.push(closeHref); router.refresh() } })}
        />
      </SheetContent>
    </Sheet>
  )
}
