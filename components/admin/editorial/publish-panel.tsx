"use client"

import * as React from "react"
import { Eye, ExternalLink, History, Loader2, RotateCcw, Save, Send, Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { StatusBadge, surface } from "../ui/primitives"

export interface PublishPanelProps {
  status: string
  isNew: boolean
  dirty: boolean
  pending: boolean
  hasUnpublishedChanges: boolean
  publishedAt: string | null
  updatedAt: string | null
  updatedByName?: string | null
  canEdit: boolean
  canPublish: boolean
  canDelete: boolean
  /** Public URL when live; preview URL works for drafts (Draft Mode). */
  liveHref?: string | null
  previewHref?: string | null
  entityLabel: string
  deleteConfirmText?: string
  onSave: () => void
  onPublish?: () => void
  onUnpublish?: () => void
  onDelete?: () => void
  publishLabel?: string
  extraActions?: React.ReactNode
  requiredHints?: string[]
}

export function PublishPanel(props: PublishPanelProps) {
  const [confirm, setConfirm] = React.useState<null | "unpublish" | "delete">(null)
  const live = props.status === "published"
  return (
    <div className={cn(surface, "overflow-hidden")}>
      <div className="flex items-center justify-between gap-2 border-b border-[#edf1f7] px-4 py-3">
        <span className="text-[13px] font-semibold text-ink">Publishing</span>
        <StatusBadge status={props.isNew ? "draft" : props.status} />
      </div>
      <div className="space-y-3 p-4 text-[13px]">
        {props.dirty ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 font-medium text-amber-900">You have unsaved changes.</p>
        ) : props.hasUnpublishedChanges ? (
          <p className="rounded-lg bg-[#eef3ff] px-3 py-2 font-medium text-deep-blue">Saved draft differs from the live version.</p>
        ) : null}
        <dl className="space-y-1.5 text-muted-foreground">
          {props.publishedAt && (
            <div className="flex justify-between gap-2">
              <dt>Last published</dt>
              <dd className="text-right text-ink" title={formatDateTime(props.publishedAt)}>{formatRelative(props.publishedAt)}</dd>
            </div>
          )}
          {props.updatedAt && (
            <div className="flex justify-between gap-2">
              <dt>Last saved</dt>
              <dd className="text-right text-ink" title={formatDateTime(props.updatedAt)}>
                {formatRelative(props.updatedAt)}
                {props.updatedByName ? ` · ${props.updatedByName}` : ""}
              </dd>
            </div>
          )}
        </dl>
        {props.requiredHints && props.requiredHints.length > 0 && (
          <div className="rounded-lg border border-[#f3dfb8] bg-[#fffaf0] px-3 py-2 text-[12.5px] text-[#7a4a00]">
            <p className="font-semibold">Before publishing</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {props.requiredHints.map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-2 pt-1">
          {props.canEdit && (
            <Button type="button" variant="outline" className="rounded-lg" onClick={props.onSave} disabled={props.pending || (!props.dirty && !props.isNew)}>
              {props.pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {props.isNew ? "Create draft" : "Save draft"}
            </Button>
          )}
          {props.canPublish && props.onPublish && !props.isNew && (
            <Button type="button" className="rounded-lg" onClick={props.onPublish} disabled={props.pending}>
              <Send className="size-4" />
              {props.publishLabel ?? (live ? (props.dirty || props.hasUnpublishedChanges ? "Publish changes" : "Republish") : "Publish")}
            </Button>
          )}
          {props.previewHref && !props.isNew && (
            <Button type="button" variant="ghost" className="rounded-lg" render={<a href={props.previewHref} target="_blank" rel="noopener noreferrer" />} disabled={props.dirty}>
              <Eye className="size-4" /> {props.dirty ? "Save to preview" : "Preview draft"}
            </Button>
          )}
          {live && props.liveHref && (
            <Button type="button" variant="ghost" className="rounded-lg" render={<a href={props.liveHref} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink className="size-4" /> View live page
            </Button>
          )}
          {props.extraActions}
        </div>

        {(live && props.canPublish && props.onUnpublish) || (props.canDelete && props.onDelete && !props.isNew) ? (
          <div className="flex flex-wrap gap-2 border-t border-[#edf1f7] pt-3">
            {live && props.canPublish && props.onUnpublish && (
              <Button type="button" variant="ghost" size="sm" className="rounded-lg text-[#9a5b00] hover:bg-amber-50 hover:text-[#7a4a00]" onClick={() => setConfirm("unpublish")}>
                <Undo2 className="size-3.5" /> Unpublish
              </Button>
            )}
            {props.canDelete && props.onDelete && !props.isNew && (
              <Button type="button" variant="ghost" size="sm" className="rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirm("delete")}>
                <Trash2 className="size-3.5" /> Delete
              </Button>
            )}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirm === "unpublish"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Unpublish this ${props.entityLabel}?`}
        description="It will disappear from the public website immediately and links to it will stop working. You can publish it again later."
        confirmLabel="Unpublish"
        tone="danger"
        pending={props.pending}
        onConfirm={() => {
          props.onUnpublish?.()
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Delete this ${props.entityLabel}?`}
        description={
          live
            ? "It is currently published: deleting removes it from the public site and its address will return “not found”. Its history stays in the audit log."
            : "The draft and its history are removed from the list. This is recorded in the audit log."
        }
        confirmLabel="Delete"
        requireText={props.deleteConfirmText}
        pending={props.pending}
        onConfirm={() => {
          props.onDelete?.()
          setConfirm(null)
        }}
      />
    </div>
  )
}

export interface RevisionItem {
  id: string
  revision: number
  kind: string
  summary: string
  createdAt: string
  createdByName: string | null
}

export function RevisionList({ revisions, canRestore, pending, onRestore }: { revisions: RevisionItem[]; canRestore: boolean; pending: boolean; onRestore: (id: string) => void }) {
  const [target, setTarget] = React.useState<RevisionItem | null>(null)
  return (
    <div className={cn(surface, "overflow-hidden")}>
      <div className="flex items-center gap-2 border-b border-[#edf1f7] px-4 py-3 text-[13px] font-semibold text-ink">
        <History className="size-4 text-muted-foreground" /> Published revisions
      </div>
      {revisions.length === 0 ? (
        <p className="px-4 py-5 text-[13px] text-muted-foreground">No published revisions yet.</p>
      ) : (
        <ol className="max-h-80 divide-y divide-[#edf1f7] overflow-y-auto">
          {revisions.map((revision) => (
            <li key={revision.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink">
                  Revision {revision.revision}
                  <span className="ml-1.5 font-normal text-muted-foreground">· {revision.kind}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground" title={formatDateTime(revision.createdAt)}>
                  {formatRelative(revision.createdAt)}
                  {revision.createdByName ? ` · ${revision.createdByName}` : ""}
                </p>
              </div>
              {canRestore && (
                <Button type="button" variant="ghost" size="xs" className="shrink-0 rounded-md" onClick={() => setTarget(revision)} disabled={pending}>
                  <RotateCcw className="size-3" /> Restore
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title={`Restore revision ${target?.revision}?`}
        description="Its content replaces the current draft (unsaved edits are lost). Nothing changes on the public site until you publish."
        confirmLabel="Restore into draft"
        tone="primary"
        pending={pending}
        onConfirm={() => {
          if (target) onRestore(target.id)
          setTarget(null)
        }}
      />
    </div>
  )
}

/** Warns before leaving the page with unsaved edits. */
export function useUnsavedChangesWarning(dirty: boolean) {
  React.useEffect(() => {
    if (!dirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [dirty])
}
