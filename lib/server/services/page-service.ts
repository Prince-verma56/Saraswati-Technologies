import "server-only"
import { and, asc, eq, inArray, sql } from "drizzle-orm"
import type { PageDefinition, SectionDefinition } from "@/lib/cms/define"
import { collectImageRefs, validateRequired } from "@/lib/cms/fields"
import { getPageDefinition, PAGE_DEFINITIONS } from "@/lib/cms/registry"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { adminUsers, cmsPages, cmsSections, contentRevisions } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { syncMediaUsages, type MediaReference } from "./media-service"
import { createRevision, getRevision } from "./revisions"

export interface StoredSection {
  key: string
  data: Record<string, unknown>
  visible: boolean
  position: number
}

/** Merges stored data over the definition's defaults and validates it. */
export function resolveSectionData(definition: SectionDefinition, stored: Record<string, unknown> | null | undefined) {
  const merged = { ...definition.defaults, ...(stored ?? {}) }
  const parsed = definition.schema.safeParse(merged)
  if (parsed.success) return parsed.data as Record<string, unknown>
  console.warn(`[cms] stored data for section "${definition.key}" is invalid; using defaults`)
  return definition.defaults as Record<string, unknown>
}

function requireDefinition(pageKey: string): PageDefinition {
  const definition = getPageDefinition(pageKey)
  if (!definition) throw new ActionError("not_found", "Unknown page.")
  return definition
}

function requireSection(definition: PageDefinition, sectionKey: string): SectionDefinition {
  const section = definition.sections.find((item) => item.key === sectionKey)
  if (!section) throw new ActionError("not_found", "Unknown section.")
  return section
}

/**
 * Creates the page and section rows for every definition that does not have
 * them yet. Existing rows are never modified. `seedValues` maps static default
 * image paths to seeded media ids.
 */
export async function ensurePageRows(executor: Executor, mapImage: (value: string) => string = (value) => value): Promise<number> {
  let created = 0
  for (const definition of PAGE_DEFINITIONS) {
    const [existing] = await executor.select({ id: cmsPages.id }).from(cmsPages).where(eq(cmsPages.key, definition.key))
    let pageId = existing?.id
    if (!pageId) {
      const live = definition.liveWithoutPublish
      const [page] = await executor
        .insert(cmsPages)
        .values({ key: definition.key, route: definition.route, title: definition.title, status: live ? "published" : "draft", publishedAt: live ? new Date() : null })
        .returning({ id: cmsPages.id })
      pageId = page.id
      created++
    }
    const sections = await executor.select({ key: cmsSections.key }).from(cmsSections).where(eq(cmsSections.pageId, pageId))
    const have = new Set(sections.map((section) => section.key))
    for (const [index, section] of definition.sections.entries()) {
      if (have.has(section.key)) continue
      const data = mapImages(section, section.defaults as Record<string, unknown>, mapImage)
      await executor.insert(cmsSections).values({
        pageId,
        key: section.key,
        draftData: data,
        draftVisible: true,
        draftPosition: index,
        publishedData: definition.liveWithoutPublish ? data : null,
        publishedVisible: true,
        publishedPosition: index,
      })
    }
  }
  return created
}

function mapImages(section: SectionDefinition, data: Record<string, unknown>, mapImage: (value: string) => string) {
  const output = structuredClone(data)
  for (const ref of collectImageRefs(section.fields, output)) {
    const parts = ref.path.split(".")
    let target: Record<string, unknown> = output
    for (const part of parts.slice(0, -1)) target = target[part] as Record<string, unknown>
    target[parts.at(-1)!] = mapImage(ref.value)
  }
  return output
}

export interface PageListItem {
  key: string
  title: string
  route: string
  group: PageDefinition["group"]
  kind: PageDefinition["kind"]
  status: "draft" | "published" | "unpublished"
  liveWithoutPublish: boolean
  hasUnpublishedChanges: boolean
  publishedAt: string | null
  draftUpdatedAt: string | null
  updatedByName: string | null
}

export async function listPages(): Promise<PageListItem[]> {
  const rows = await getDb()
    .select({ page: cmsPages, updatedByName: adminUsers.name })
    .from(cmsPages)
    .leftJoin(adminUsers, eq(adminUsers.id, cmsPages.draftUpdatedById))
  const byKey = new Map(rows.map((row) => [row.page.key, row]))
  return PAGE_DEFINITIONS.map((definition) => {
    const row = byKey.get(definition.key)
    return {
      key: definition.key,
      title: definition.title,
      route: definition.route,
      group: definition.group,
      kind: definition.kind,
      status: row?.page.status ?? "draft",
      liveWithoutPublish: definition.liveWithoutPublish,
      hasUnpublishedChanges: row
        ? !row.page.publishedAt || row.page.draftUpdatedAt.getTime() > row.page.publishedAt.getTime()
        : false,
      publishedAt: row?.page.publishedAt?.toISOString() ?? null,
      draftUpdatedAt: row?.page.draftUpdatedAt.toISOString() ?? null,
      updatedByName: row?.updatedByName ?? null,
    }
  })
}

export interface EditableSection {
  key: string
  data: Record<string, unknown>
  visible: boolean
  position: number
  version: number
  publishedVisible: boolean
  updatedAt: string
  updatedByName: string | null
}

export async function getPageForEdit(pageKey: string) {
  const definition = getPageDefinition(pageKey)
  if (!definition) return null
  const db = getDb()
  const [page] = await db.select().from(cmsPages).where(eq(cmsPages.key, pageKey))
  if (!page) return null
  const rows = await db
    .select({ section: cmsSections, updatedByName: adminUsers.name })
    .from(cmsSections)
    .leftJoin(adminUsers, eq(adminUsers.id, cmsSections.updatedById))
    .where(eq(cmsSections.pageId, page.id))
    .orderBy(asc(cmsSections.draftPosition))
  const sections: EditableSection[] = rows.flatMap(({ section, updatedByName }) => {
    const sectionDefinition = definition.sections.find((item) => item.key === section.key)
    if (!sectionDefinition) return []
    return [{
      key: section.key,
      data: resolveSectionData(sectionDefinition, section.draftData),
      visible: sectionDefinition.locked ? true : section.draftVisible,
      position: section.draftPosition,
      version: section.version,
      publishedVisible: section.publishedVisible,
      updatedAt: section.updatedAt.toISOString(),
      updatedByName,
    }]
  })
  return {
    page: {
      key: page.key,
      title: definition.title,
      route: definition.route,
      status: page.status,
      publishedAt: page.publishedAt?.toISOString() ?? null,
      draftUpdatedAt: page.draftUpdatedAt.toISOString(),
      hasUnpublishedChanges: !page.publishedAt || page.draftUpdatedAt > page.publishedAt,
    },
    sections,
  }
}

function pageReferences(definition: PageDefinition, sections: { key: string; draftData: Record<string, unknown>; publishedData: Record<string, unknown> | null }[]): MediaReference[] {
  const references: MediaReference[] = []
  for (const section of sections) {
    const sectionDefinition = definition.sections.find((item) => item.key === section.key)
    if (!sectionDefinition) continue
    for (const [state, data] of [["draft", section.draftData], ["published", section.publishedData]] as const) {
      if (!data) continue
      for (const ref of collectImageRefs(sectionDefinition.fields, data)) {
        references.push({ value: ref.value, field: `${section.key}.${ref.path}.${state}`, label: `${definition.title} › ${sectionDefinition.label}` })
      }
    }
  }
  return references
}

async function syncPageMedia(tx: Executor, definition: PageDefinition, pageId: string) {
  const sections = await tx
    .select({ key: cmsSections.key, draftData: cmsSections.draftData, publishedData: cmsSections.publishedData })
    .from(cmsSections)
    .where(eq(cmsSections.pageId, pageId))
  await syncMediaUsages(tx, "page", definition.key, pageReferences(definition, sections))
}

async function lockPage(tx: Executor, pageKey: string) {
  const [page] = await tx.select().from(cmsPages).where(eq(cmsPages.key, pageKey)).for("update")
  if (!page) throw new ActionError("not_found", "This page has not been initialised. Run the database seed.")
  return page
}

export async function saveSectionDraft(
  admin: AdminContext,
  input: { pageKey: string; sectionKey: string; data: Record<string, unknown>; visible: boolean; version: number }
): Promise<{ version: number }> {
  const definition = requireDefinition(input.pageKey)
  const sectionDefinition = requireSection(definition, input.sectionKey)
  const parsed = sectionDefinition.schema.safeParse({ ...sectionDefinition.defaults, ...input.data })
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of parsed.error.issues) (fieldErrors[issue.path.join(".")] ??= []).push(issue.message)
    throw new ActionError("invalid", "Please correct the highlighted fields.", fieldErrors)
  }

  return getDb().transaction(async (tx) => {
    const page = await lockPage(tx, input.pageKey)
    const updated = await tx
      .update(cmsSections)
      .set({
        draftData: parsed.data as Record<string, unknown>,
        draftVisible: sectionDefinition.locked ? true : input.visible,
        version: sql`${cmsSections.version} + 1`,
        updatedAt: new Date(),
        updatedById: admin.user.id,
      })
      .where(and(eq(cmsSections.pageId, page.id), eq(cmsSections.key, input.sectionKey), eq(cmsSections.version, input.version)))
      .returning({ version: cmsSections.version })
    if (updated.length === 0) {
      throw new ActionError("conflict", "Someone else saved this section after you opened it. Reload to see their changes before saving.")
    }
    await tx.update(cmsPages).set({ draftUpdatedAt: new Date(), draftUpdatedById: admin.user.id }).where(eq(cmsPages.id, page.id))
    await syncPageMedia(tx, definition, page.id)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.draft_saved",
      entityType: "page",
      entityId: definition.key,
      summary: `Saved draft of ${definition.title} › ${sectionDefinition.label}`,
      metadata: { section: sectionDefinition.key, visible: input.visible },
    })
    return { version: updated[0].version }
  })
}

export async function saveSectionLayout(
  admin: AdminContext,
  input: { pageKey: string; sections: { key: string; visible: boolean }[] }
): Promise<void> {
  const definition = requireDefinition(input.pageKey)
  const keys = input.sections.map((section) => section.key)
  const expected = definition.sections.map((section) => section.key)
  if (keys.length !== expected.length || !expected.every((key) => keys.includes(key))) {
    throw new ActionError("invalid", "The section list is out of date. Reload the page.")
  }
  // Locked sections keep their defined position; the rest are ordered as submitted.
  definition.sections.forEach((section, index) => {
    if (section.locked && keys.indexOf(section.key) !== index) {
      throw new ActionError("invalid", `${section.label} has a fixed position on this page.`)
    }
  })

  await getDb().transaction(async (tx) => {
    const page = await lockPage(tx, input.pageKey)
    for (const [position, section] of input.sections.entries()) {
      const sectionDefinition = requireSection(definition, section.key)
      await tx
        .update(cmsSections)
        .set({ draftPosition: position, draftVisible: sectionDefinition.locked ? true : section.visible, updatedAt: new Date(), updatedById: admin.user.id })
        .where(and(eq(cmsSections.pageId, page.id), eq(cmsSections.key, section.key)))
    }
    await tx.update(cmsPages).set({ draftUpdatedAt: new Date(), draftUpdatedById: admin.user.id }).where(eq(cmsPages.id, page.id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.layout_saved",
      entityType: "page",
      entityId: definition.key,
      summary: `Updated section order/visibility on ${definition.title} (draft)`,
      metadata: { order: keys, hidden: input.sections.filter((section) => !section.visible).map((section) => section.key) },
    })
  })
}

/** Publish-time validation: every visible section must have its required fields. */
export function validatePageForPublish(definition: PageDefinition, sections: { key: string; data: Record<string, unknown>; visible: boolean }[]) {
  const errors: Record<string, string[]> = {}
  for (const section of sections) {
    const sectionDefinition = definition.sections.find((item) => item.key === section.key)
    if (!sectionDefinition || (!section.visible && !sectionDefinition.locked)) continue
    for (const [path, messages] of Object.entries(validateRequired(sectionDefinition.fields, section.data))) {
      errors[`${section.key}.${path}`] = messages
    }
  }
  return errors
}

export async function publishPage(admin: AdminContext, pageKey: string): Promise<{ revision: number }> {
  const definition = requireDefinition(pageKey)
  const result = await getDb().transaction(async (tx) => {
    const page = await lockPage(tx, pageKey)
    const rows = await tx.select().from(cmsSections).where(eq(cmsSections.pageId, page.id)).orderBy(asc(cmsSections.draftPosition))
    const sections = rows.flatMap((row) => {
      const sectionDefinition = definition.sections.find((item) => item.key === row.key)
      return sectionDefinition
        ? [{ key: row.key, data: resolveSectionData(sectionDefinition, row.draftData), visible: sectionDefinition.locked ? true : row.draftVisible, position: row.draftPosition }]
        : []
    })
    const errors = validatePageForPublish(definition, sections)
    if (Object.keys(errors).length > 0) {
      const labels = [...new Set(Object.keys(errors).map((key) => requireSection(definition, key.split(".")[0]).label))]
      throw new ActionError("invalid", `Complete the required fields before publishing: ${labels.join(", ")}.`, errors)
    }
    for (const section of sections) {
      await tx
        .update(cmsSections)
        .set({ publishedData: section.data, publishedVisible: section.visible, publishedPosition: section.position })
        .where(and(eq(cmsSections.pageId, page.id), eq(cmsSections.key, section.key)))
    }
    const now = new Date()
    await tx.update(cmsPages).set({ status: "published", publishedAt: now, publishedById: admin.user.id, draftUpdatedAt: now }).where(eq(cmsPages.id, page.id))
    const revision = await createRevision(tx, {
      entityType: "page",
      entityId: definition.key,
      kind: "publish",
      summary: `Published ${definition.title}`,
      snapshot: { sections },
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await syncPageMedia(tx, definition, page.id)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.published",
      entityType: "page",
      entityId: definition.key,
      summary: `Published ${definition.title} (revision ${revision})`,
    })
    return { revision }
  })
  await invalidatePublicContent([CACHE_TAGS.page(pageKey)])
  return result
}

export async function unpublishPage(admin: AdminContext, pageKey: string): Promise<void> {
  const definition = requireDefinition(pageKey)
  await getDb().transaction(async (tx) => {
    const page = await lockPage(tx, pageKey)
    if (page.status !== "published") throw new ActionError("invalid", "This page is not published.")
    await tx.update(cmsPages).set({ status: "unpublished" }).where(eq(cmsPages.id, page.id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.unpublished",
      entityType: "page",
      entityId: definition.key,
      summary: definition.liveWithoutPublish
        ? `Unpublished ${definition.title}; the route now shows its built-in verified content`
        : `Unpublished ${definition.title}; the route is offline`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.page(pageKey)])
}

/** Restores a published revision into the draft (it is not published automatically). */
export async function restorePageRevision(admin: AdminContext, pageKey: string, revisionId: string): Promise<void> {
  const definition = requireDefinition(pageKey)
  const revision = await getRevision(revisionId)
  if (!revision || revision.entityType !== "page" || revision.entityId !== pageKey) throw new ActionError("not_found", "Revision not found.")
  const snapshot = revision.snapshot as { sections?: StoredSection[] }
  if (!Array.isArray(snapshot.sections)) throw new ActionError("invalid", "This revision cannot be restored.")

  await getDb().transaction(async (tx) => {
    const page = await lockPage(tx, pageKey)
    for (const section of snapshot.sections!) {
      const sectionDefinition = definition.sections.find((item) => item.key === section.key)
      if (!sectionDefinition) continue
      await tx
        .update(cmsSections)
        .set({
          draftData: resolveSectionData(sectionDefinition, section.data),
          draftVisible: sectionDefinition.locked ? true : section.visible,
          draftPosition: section.position,
          version: sql`${cmsSections.version} + 1`,
          updatedAt: new Date(),
          updatedById: admin.user.id,
        })
        .where(and(eq(cmsSections.pageId, page.id), eq(cmsSections.key, section.key)))
    }
    await tx.update(cmsPages).set({ draftUpdatedAt: new Date(), draftUpdatedById: admin.user.id }).where(eq(cmsPages.id, page.id))
    await syncPageMedia(tx, definition, page.id)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.revision_restored",
      entityType: "page",
      entityId: definition.key,
      summary: `Restored revision ${revision.revision} of ${definition.title} into the draft`,
    })
  })
}

/** Discards unpublished draft changes, returning every section to its published state. */
export async function discardPageDraft(admin: AdminContext, pageKey: string): Promise<void> {
  const definition = requireDefinition(pageKey)
  await getDb().transaction(async (tx) => {
    const page = await lockPage(tx, pageKey)
    const rows = await tx.select().from(cmsSections).where(eq(cmsSections.pageId, page.id))
    for (const row of rows) {
      const sectionDefinition = definition.sections.find((item) => item.key === row.key)
      if (!sectionDefinition) continue
      await tx
        .update(cmsSections)
        .set({
          draftData: row.publishedData ?? (sectionDefinition.defaults as Record<string, unknown>),
          draftVisible: row.publishedVisible,
          draftPosition: row.publishedPosition,
          version: sql`${cmsSections.version} + 1`,
          updatedAt: new Date(),
          updatedById: admin.user.id,
        })
        .where(eq(cmsSections.id, row.id))
    }
    await tx.update(cmsPages).set({ draftUpdatedAt: page.publishedAt ?? new Date() }).where(eq(cmsPages.id, page.id))
    await syncPageMedia(tx, definition, page.id)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "content.draft_discarded",
      entityType: "page",
      entityId: definition.key,
      summary: `Discarded unpublished changes on ${definition.title}`,
    })
  })
}

/**
 * Public read. Returns the published sections (or drafts in preview mode),
 * merged over defaults. `null` means the page has no live CMS content: the
 * route falls back to its built-in content, or is offline if it has none.
 */
export async function readPageSections(pageKey: string, options: { draft: boolean }): Promise<StoredSection[] | null> {
  const definition = getPageDefinition(pageKey)
  if (!definition) return null
  const db = getDb()
  const [page] = await db.select().from(cmsPages).where(eq(cmsPages.key, pageKey))
  if (!page) return null
  if (!options.draft && page.status !== "published") return null
  const rows = await db.select().from(cmsSections).where(eq(cmsSections.pageId, page.id))
  const sections = rows.flatMap((row) => {
    const sectionDefinition = definition.sections.find((item) => item.key === row.key)
    if (!sectionDefinition) return []
    const data = options.draft ? row.draftData : row.publishedData
    if (!data && !options.draft) return []
    return [{
      key: row.key,
      data: resolveSectionData(sectionDefinition, data),
      visible: sectionDefinition.locked ? true : options.draft ? row.draftVisible : row.publishedVisible,
      position: options.draft ? row.draftPosition : row.publishedPosition,
    }]
  })
  return sections.sort((a, b) => a.position - b.position)
}

export async function countPublishedPages(): Promise<number> {
  const keys = PAGE_DEFINITIONS.map((definition) => definition.key)
  const rows = await getDb().select({ key: cmsPages.key }).from(cmsPages).where(and(eq(cmsPages.status, "published"), inArray(cmsPages.key, keys)))
  return rows.length
}

/** Rebuilds media usage rows for every page (seed and maintenance). */
export async function rebuildPageMediaUsages(executor: Executor): Promise<void> {
  const pages = await executor.select({ id: cmsPages.id, key: cmsPages.key }).from(cmsPages)
  for (const page of pages) {
    const definition = getPageDefinition(page.key)
    if (definition) await syncPageMedia(executor, definition, page.id)
  }
}

/** Initial revision for pages imported by the seed, so the verified copy can always be restored. */
export async function recordInitialPageRevisions(executor: Executor, actor: { id: string; name: string }): Promise<void> {
  const pages = await executor.select({ id: cmsPages.id, key: cmsPages.key, status: cmsPages.status }).from(cmsPages)
  for (const page of pages) {
    const definition = getPageDefinition(page.key)
    if (!definition || page.status !== "published") continue
    const existing = await executor.select({ id: contentRevisions.id }).from(contentRevisions).where(and(eq(contentRevisions.entityType, "page"), eq(contentRevisions.entityId, page.key))).limit(1)
    if (existing.length) continue
    const rows = await executor.select().from(cmsSections).where(eq(cmsSections.pageId, page.id))
    await createRevision(executor, {
      entityType: "page",
      entityId: page.key,
      kind: "publish",
      summary: "Imported verified built-in content",
      snapshot: { sections: rows.map((row) => ({ key: row.key, data: row.publishedData ?? row.draftData, visible: row.publishedVisible, position: row.publishedPosition })) },
      actor,
    })
  }
}
