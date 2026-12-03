"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Loader2, Lock, Save, Send, Undo2, ExternalLink, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { discardDraftAction, publishPageAction, restorePageRevisionAction, saveLayoutAction, saveSectionAction, unpublishPageAction } from "@/app/admin/_actions/content"
import { getPageDefinition } from "@/lib/cms/registry"
import { formatRelative } from "@/lib/admin/format"
import type { MediaSummary } from "@/lib/admin/validation/media"
import { cn } from "@/lib/utils"
import { RevisionList, useUnsavedChangesWarning, type RevisionItem } from "../editorial/publish-panel"
import { ConfirmDialog } from "../ui/confirm-dialog"
import { FormError } from "../ui/fields"
import { move } from "../ui/list-editors"
import { Badge, StatusBadge, surface } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"
import { SectionFields } from "./section-fields"

export interface EditorSection {
  key: string
  data: Record<string, unknown>
  visible: boolean
  version: number
  updatedAt: string
  updatedByName: string | null
}

export interface PageEditorProps {
  pageKey: string
  page: { status: "draft" | "published" | "unpublished"; route: string; publishedAt: string | null; hasUnpublishedChanges: boolean; liveWithoutPublish: boolean }
  sections: EditorSection[]
  media: Record<string, MediaSummary>
  revisions: RevisionItem[]
  permissions: { edit: boolean; publish: boolean; uploadMedia: boolean }
}

export function PageEditor({ pageKey, page, sections: initialSections, media: initialMedia, revisions, permissions }: PageEditorProps) {
  const definition = getPageDefinition(pageKey)!
  const [sections, setSections] = React.useState(initialSections)
  const [saved, setSaved] = React.useState(() => Object.fromEntries(initialSections.map((section) => [section.key, { data: section.data, version: section.version }])))
  const [selected, setSelected] = React.useState(() => initialSections.find((section) => definition.sections.find((item) => item.key === section.key && Object.keys(item.fields).length > 0))?.key ?? initialSections[0]?.key)
  const [pendingSwitch, setPendingSwitch] = React.useState<string | null>(null)
  const [confirm, setConfirm] = React.useState<null | "unpublish" | "discard">(null)
  const [dragIndex, setDragIndex] = React.useState<number | null>(null)
  const [media, setMedia] = React.useState(initialMedia)
  const { run, pending, fieldErrors, setFieldErrors, formError } = useAdminAction()

  // Reconcile with refreshed server data (React's "adjust state when a prop
  // changes" pattern): clean sections adopt the server copy; sections with
  // unsaved edits keep the edits AND their original version, so a concurrent
  // change is still reported as a conflict instead of being overwritten.
  const [serverSections, setServerSections] = React.useState(initialSections)
  if (serverSections !== initialSections) {
    const isDirty = (key: string) => {
      const local = sections.find((section) => section.key === key)
      return Boolean(local && JSON.stringify(local.data) !== JSON.stringify(saved[key]?.data))
    }
    const localLayoutDirty =
      JSON.stringify(sections.map((section) => [section.key, section.visible])) !== JSON.stringify(serverSections.map((section) => [section.key, section.visible]))
    const base = localLayoutDirty ? sections.map((local) => initialSections.find((server) => server.key === local.key) ?? local) : initialSections
    setServerSections(initialSections)
    setSections(
      base.map((server) => {
        const local = sections.find((section) => section.key === server.key)
        return {
          ...server,
          visible: localLayoutDirty && local ? local.visible : server.visible,
          data: local && isDirty(server.key) ? local.data : server.data,
        }
      })
    )
    setSaved((map) => Object.fromEntries(initialSections.map((server) => [server.key, isDirty(server.key) ? map[server.key] : { data: server.data, version: server.version }])))
  }

  const layoutDirty = JSON.stringify(sections.map((section) => [section.key, section.visible])) !== JSON.stringify(serverSections.map((section) => [section.key, section.visible]))
  const sectionDirty = (key: string) => JSON.stringify(sections.find((section) => section.key === key)?.data) !== JSON.stringify(saved[key]?.data)
  const anySectionDirty = sections.some((section) => sectionDirty(section.key))
  const dirty = layoutDirty || anySectionDirty
  useUnsavedChangesWarning(dirty)

  const current = sections.find((section) => section.key === selected)
  const currentDefinition = definition.sections.find((section) => section.key === selected)
  const currentErrors = Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([key]) => key.startsWith(`${selected}.`))
      .map(([key, messages]) => [key.slice(String(selected).length + 1), messages])
  )
  const sectionHasErrors = (key: string) => Object.keys(fieldErrors).some((path) => path.startsWith(`${key}.`))
  const lockedIndex = (key: string) => definition.sections.find((section) => section.key === key)?.locked

  const choose = (key: string) => {
    if (key === selected) return
    if (selected && sectionDirty(selected)) setPendingSwitch(key)
    else setSelected(key)
  }

  const updateData = (data: Record<string, unknown>) => setSections((list) => list.map((section) => (section.key === selected ? { ...section, data } : section)))
  const toggleVisible = (key: string) => setSections((list) => list.map((section) => (section.key === key ? { ...section, visible: !section.visible } : section)))
  const reorder = (from: number, to: number) => {
    if (lockedIndex(sections[from].key) || lockedIndex(sections[to]?.key ?? "")) return
    setSections((list) => move(list, from, to))
  }

  const saveSection = () => {
    if (!current) return
    void run(
      () => saveSectionAction({ pageKey, sectionKey: current.key, data: current.data, visible: current.visible, version: saved[current.key].version }),
      {
        onSuccess: (result) => {
          if (result) setSaved((map) => ({ ...map, [current.key]: { data: current.data, version: result.version } }))
          setFieldErrors({})
        },
      }
    )
  }

  const discardSection = () => {
    if (!selected) return
    setSections((list) => list.map((section) => (section.key === selected ? { ...section, data: saved[selected].data } : section)))
  }

  const live = page.status === "published"
  const editable = permissions.edit

  return (
    <div className="space-y-5">
      {/* Workspace bar: stays in view while editing long pages, so status and
          publish actions are always one glance away. */}
      <div className={cn(surface, "sticky top-[4.5rem] z-10 flex flex-col gap-3 bg-white/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-white/85 sm:flex-row sm:items-center sm:justify-between sm:p-4")}>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <StatusBadge status={page.status} />
          {dirty && (
            <Badge tone="amber" dot>
              Unsaved changes
            </Badge>
          )}
          {page.hasUnpublishedChanges && live && <Badge tone="amber" dot={false}>Draft differs from live</Badge>}
          {!live && page.liveWithoutPublish && <span className="text-muted-foreground">Public page shows its built-in content</span>}
          {!live && !page.liveWithoutPublish && <span className="text-muted-foreground">Public route is offline until published</span>}
          {page.publishedAt && <span className="text-muted-foreground">· Published {formatRelative(page.publishedAt)}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="rounded-lg" render={<a href={`/api/preview?path=${encodeURIComponent(page.route)}`} target="_blank" rel="noopener noreferrer" />} disabled={dirty}>
            <Eye className="size-4" /> {dirty ? "Save to preview" : "Preview draft"}
          </Button>
          {live && (
            <Button variant="ghost" className="rounded-lg" render={<a href={page.route} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink className="size-4" /> View live
            </Button>
          )}
          {editable && page.hasUnpublishedChanges && (
            <Button variant="outline" className="rounded-lg" onClick={() => setConfirm("discard")} disabled={pending}>
              <Trash2 className="size-4" /> Discard draft
            </Button>
          )}
          {permissions.publish && live && (
            <Button variant="outline" className="rounded-lg" onClick={() => setConfirm("unpublish")} disabled={pending}>
              <Undo2 className="size-4" /> Unpublish
            </Button>
          )}
          {permissions.publish && (
            <Button className="rounded-lg" disabled={pending || dirty} onClick={() => void run(() => publishPageAction({ pageKey }))} title={dirty ? "Save your changes first" : undefined}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {live ? "Publish changes" : "Publish page"}
            </Button>
          )}
        </div>
      </div>
      <FormError message={formError} />

      <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className={cn(surface, "overflow-hidden")}>
            <div className="flex items-center justify-between border-b border-[#edf1f7] px-4 py-3">
              <span className="text-[13px] font-semibold text-ink">Sections</span>
              {layoutDirty && <Badge tone="amber" dot={false}>Unsaved order</Badge>}
            </div>
            <ol className="space-y-1 p-2">
              {sections.map((section, index) => {
                const sectionDefinition = definition.sections.find((item) => item.key === section.key)
                if (!sectionDefinition) return null
                const locked = sectionDefinition.locked
                const hasFields = Object.keys(sectionDefinition.fields).length > 0
                const isDirty = sectionDirty(section.key)
                return (
                  <li
                    key={section.key}
                    draggable={editable && !locked && !anySectionDirty}
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(event) => {
                      event.preventDefault()
                      if (dragIndex === null || dragIndex === index) return
                      if (lockedIndex(section.key)) return
                      reorder(dragIndex, index)
                      setDragIndex(index)
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={cn(
                      "group flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors",
                      selected === section.key ? "border-primary/40 bg-[#f1f6ff]" : "border-transparent hover:bg-[#f6f8fc]",
                      dragIndex === index && "border-primary shadow-sm"
                    )}
                  >
                    {locked ? <Lock aria-label="Fixed position" className="size-3.5 shrink-0 text-[#b4bfd4]" /> : <GripVertical aria-hidden="true" className="size-3.5 shrink-0 cursor-grab text-[#b4bfd4]" />}
                    <button
                      type="button"
                      onClick={() => choose(section.key)}
                      className={cn("min-w-0 flex-1 truncate text-left text-[13px] font-medium", section.visible ? "text-ink" : "text-muted-foreground line-through decoration-[#c3ccdb]")}
                      aria-current={selected === section.key ? "true" : undefined}
                    >
                      {sectionDefinition.label}
                      {!hasFields && <span className="ml-1 text-[11px] font-normal text-muted-foreground no-underline">(layout)</span>}
                    </button>
                    {isDirty && <span className="size-1.5 shrink-0 rounded-full bg-amber-500" aria-label="Unsaved changes" />}
                    {sectionHasErrors(section.key) && <span className="size-1.5 shrink-0 rounded-full bg-destructive" aria-label="Has errors" />}
                    {editable && !locked && (
                      <span className="flex shrink-0 items-center opacity-70 group-hover:opacity-100">
                        <button type="button" className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-white hover:text-ink disabled:opacity-30" disabled={anySectionDirty || index === 0 || Boolean(lockedIndex(sections[index - 1]?.key ?? ""))} onClick={() => reorder(index, index - 1)} aria-label={`Move ${sectionDefinition.label} up`}>
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button type="button" className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-white hover:text-ink disabled:opacity-30" disabled={anySectionDirty || index === sections.length - 1} onClick={() => reorder(index, index + 1)} aria-label={`Move ${sectionDefinition.label} down`}>
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button type="button" className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-white hover:text-ink disabled:opacity-30" disabled={anySectionDirty} onClick={() => toggleVisible(section.key)} aria-label={section.visible ? `Hide ${sectionDefinition.label}` : `Show ${sectionDefinition.label}`} aria-pressed={!section.visible}>
                          {section.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                        </button>
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
            {editable && layoutDirty && (
              <div className="flex gap-2 border-t border-[#edf1f7] p-3">
                <Button size="sm" variant="ghost" className="rounded-lg" onClick={() => setSections((list) => serverSections.map((section) => ({ ...section, data: list.find((item) => item.key === section.key)?.data ?? section.data })))}>
                  Reset
                </Button>
                <Button size="sm" className="flex-1 rounded-lg" disabled={pending || anySectionDirty} onClick={() => void run(() => saveLayoutAction({ pageKey, sections: sections.map((section) => ({ key: section.key, visible: section.visible })) }))}>
                  <Save className="size-3.5" /> Save layout
                </Button>
              </div>
            )}
            {anySectionDirty && editable && <p className="border-t border-[#edf1f7] px-4 py-2 text-[11.5px] text-muted-foreground">Save or discard section edits to rearrange.</p>}
          </div>
          <RevisionList revisions={revisions} canRestore={editable} pending={pending} onRestore={(revisionId) => void run(() => restorePageRevisionAction({ pageKey, revisionId }))} />
        </div>

        <div className={cn(surface, "min-w-0 overflow-hidden")}>
          {current && currentDefinition ? (
            <>
              <div className="flex flex-col gap-2 border-b border-[#edf1f7] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">{currentDefinition.label}</h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{currentDefinition.description}</p>
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Last saved {formatRelative(current.updatedAt)}
                    {current.updatedByName ? ` by ${current.updatedByName}` : ""}
                    {!current.visible && " · Hidden on the page"}
                  </p>
                </div>
                {editable && Object.keys(currentDefinition.fields).length > 0 && (
                  <div className="flex shrink-0 gap-2">
                    {sectionDirty(current.key) && (
                      <Button variant="ghost" size="sm" className="rounded-lg" onClick={discardSection}>
                        Revert
                      </Button>
                    )}
                    <Button size="sm" className="rounded-lg" onClick={saveSection} disabled={pending || !sectionDirty(current.key) || layoutDirty} title={layoutDirty ? "Save the section layout first" : undefined}>
                      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save section
                    </Button>
                  </div>
                )}
              </div>
              <div className="p-5">
                {Object.keys(currentDefinition.fields).length === 0 ? (
                  <p className="rounded-xl bg-[#f6f8fc] px-4 py-6 text-center text-[13px] text-muted-foreground">
                    This section&apos;s content is maintained in the website code. You can show, hide{currentDefinition.locked ? "" : " or reorder"} it from the section list.
                  </p>
                ) : (
                  <fieldset disabled={!editable || pending}>
                    <SectionFields
                      fields={currentDefinition.fields}
                      data={current.data}
                      onChange={updateData}
                      errors={currentErrors}
                      media={media}
                      onMedia={(asset) => asset && setMedia((map) => ({ ...map, [asset.id]: asset }))}
                      canUpload={permissions.uploadMedia}
                    />
                  </fieldset>
                )}
              </div>
            </>
          ) : (
            <p className="p-8 text-center text-sm text-muted-foreground">Select a section to edit.</p>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingSwitch)}
        onOpenChange={(open) => !open && setPendingSwitch(null)}
        title="Unsaved section changes"
        description="Save or discard your changes to this section before editing another one."
        confirmLabel="Discard changes"
        onConfirm={() => {
          discardSection()
          setSelected(pendingSwitch ?? selected)
          setPendingSwitch(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "unpublish"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Unpublish ${definition.title}?`}
        description={page.liveWithoutPublish ? "The public page reverts to its built-in verified content. Your managed content is kept and can be published again." : "The public page goes offline (not found) until it is published again."}
        confirmLabel="Unpublish"
        pending={pending}
        onConfirm={() => {
          void run(() => unpublishPageAction({ pageKey }))
          setConfirm(null)
        }}
      />
      <ConfirmDialog
        open={confirm === "discard"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Discard all draft changes?"
        description="Every section returns to its published version. This cannot be undone."
        confirmLabel="Discard draft"
        pending={pending}
        onConfirm={() => {
          void run(() => discardDraftAction({ pageKey }))
          setConfirm(null)
        }}
      />
    </div>
  )
}
