import "server-only"
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm"
import {
  softwarePackageInputSchema,
  softwarePackageRequiredErrors,
  type DownloadCategorySummary,
  type SoftwarePackageData,
} from "@/lib/admin/validation/downloads"
import { driveFileDownloadUrl, driveFileViewUrl, driveFolderUrl } from "@/lib/downloads/drive"
import type { DownloadPlatform, ResourceVisibility } from "@/lib/downloads/format"
import { changedFields, recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { adminUsers, downloadCategories, softwarePackages, softwareReleases } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"
import { likeTerm, rethrowSlugConflict, throwIfErrors, whereAll, type ListParams } from "./editorial-shared"
import { syncMediaUsages, type MediaReference } from "./media-service"
import { createRevision, getRevision } from "./revisions"

/**
 * Software packages: the catalogue behind /downloads.
 *
 * Built on exactly the same lifecycle as the editorial entities — draft in the
 * columns, a validated snapshot in `published_data`, soft deletion — so an
 * administrator who has published a case study already knows how this works.
 *
 * Two things are particular to it.
 *
 * **Every URL is built, never stored.** The row holds a Drive *identifier*;
 * the snapshot carries URLs produced by `lib/downloads/drive`. So the only
 * addresses the public site can emit are ones this application composed
 * against an allow-listed host.
 *
 * **A version change is recorded, not overwritten.** Publishing a package
 * whose file or version differs from the one on offer stamps the previous
 * release as superseded and opens a new one, so the history of what was
 * shipped survives the edit that replaced it.
 */

type PackageRow = typeof softwarePackages.$inferSelect

/** The shape the public page reads. Everything on a card, nothing else. */
export interface PublishedSoftwarePackage {
  id: string
  slug: string
  name: string
  summary: string
  description: string
  platform: DownloadPlatform
  categoryKey: string
  categoryLabel: string
  version: string
  fileFormat: string
  fileName: string
  fileSizeBytes: number
  releaseDate: string | null
  fileUpdatedAt: string | null
  systemRequirements: string[]
  releaseNotes: string
  installationNotes: string
  iconImageId: string | null
  visibility: ResourceVisibility
  isLatest: boolean
  /** Built here, from the stored identifier, against the approved host. */
  downloadUrl: string
  viewUrl: string
  folderUrl: string
  redirectFrom: string[]
}

export function packageToInput(row: PackageRow): SoftwarePackageData {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    summary: row.summary,
    description: row.description,
    platform: row.platform,
    categoryId: row.categoryId,
    version: row.version,
    fileFormat: row.fileFormat,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    releaseDate: row.releaseDate,
    fileUpdatedAt: row.fileUpdatedAt ? row.fileUpdatedAt.toISOString() : null,
    systemRequirements: row.systemRequirements,
    releaseNotes: row.releaseNotes,
    installationNotes: row.installationNotes,
    driveFileId: row.driveFileId,
    driveFolderId: row.driveFolderId,
    iconImageId: row.iconImageId,
    visibility: row.visibility,
    publishFrom: row.publishFrom ? row.publishFrom.toISOString() : null,
  }
}

function columns(data: SoftwarePackageData) {
  const { id: _id, fileUpdatedAt, publishFrom, ...rest } = data
  void _id
  return {
    ...rest,
    fileUpdatedAt: fileUpdatedAt ? new Date(fileUpdatedAt) : null,
    publishFrom: publishFrom ? new Date(publishFrom) : null,
  }
}

function references(row: PackageRow): MediaReference[] {
  if (row.deletedAt) return []
  const label = `Software package › ${row.name}`
  const refs: MediaReference[] = []
  if (row.iconImageId) refs.push({ value: row.iconImageId, field: "icon", label })
  const published = row.publishedData as Partial<PublishedSoftwarePackage> | null
  if (published?.iconImageId) refs.push({ value: published.iconImageId, field: "published.icon", label })
  return refs
}

const syncMedia = (tx: Executor, row: PackageRow) => syncMediaUsages(tx, "software_package", row.id, references(row))

// ── Categories ──────────────────────────────────────────────────────────────

export async function listDownloadCategories(kind?: "software" | "document"): Promise<DownloadCategorySummary[]> {
  const rows = await getDb()
    .select()
    .from(downloadCategories)
    .where(whereAll([eq(downloadCategories.active, true), kind ? eq(downloadCategories.kind, kind) : undefined]))
    .orderBy(asc(downloadCategories.position), asc(downloadCategories.label))
  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    label: row.label,
    description: row.description,
    kind: row.kind === "document" ? "document" : "software",
    position: row.position,
  }))
}

// ── Admin reads ─────────────────────────────────────────────────────────────

export interface PackageListParams extends ListParams {
  platform?: string
}

export async function listSoftwarePackages(params: PackageListParams) {
  const db = getDb()
  const where = whereAll([
    isNull(softwarePackages.deletedAt),
    params.q ? or(ilike(softwarePackages.name, likeTerm(params.q)), ilike(softwarePackages.fileName, likeTerm(params.q))) : undefined,
    params.status === "draft" || params.status === "published" || params.status === "archived"
      ? eq(softwarePackages.status, params.status)
      : undefined,
    params.platform === "windows" || params.platform === "macos" || params.platform === "linux" || params.platform === "cross_platform"
      ? eq(softwarePackages.platform, params.platform)
      : undefined,
  ])
  const order =
    params.sort === "name"
      ? [asc(softwarePackages.name)]
      : params.sort === "updated"
        ? [desc(softwarePackages.updatedAt)]
        : [asc(softwarePackages.position), asc(softwarePackages.name)]

  const [rows, [totals]] = await Promise.all([
    db
      .select({ row: softwarePackages, updatedByName: adminUsers.name, categoryLabel: downloadCategories.label })
      .from(softwarePackages)
      .leftJoin(adminUsers, eq(adminUsers.id, softwarePackages.updatedById))
      .leftJoin(downloadCategories, eq(downloadCategories.id, softwarePackages.categoryId))
      .where(where)
      .orderBy(...order)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(softwarePackages).where(where),
  ])

  return {
    total: totals?.total ?? 0,
    items: rows.map(({ row, updatedByName, categoryLabel }) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      platform: row.platform,
      version: row.version,
      fileFormat: row.fileFormat,
      fileSizeBytes: row.fileSizeBytes,
      visibility: row.visibility,
      categoryLabel: categoryLabel ?? "",
      status: row.status,
      iconImageId: row.iconImageId,
      scheduledFor: row.status === "published" && row.publishFrom && row.publishFrom > new Date() ? row.publishFrom.toISOString() : null,
      hasUnpublishedChanges: row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt),
      updatedAt: row.updatedAt.toISOString(),
      updatedByName,
    })),
  }
}

export async function getSoftwarePackage(id: string) {
  const [row] = await getDb().select().from(softwarePackages).where(eq(softwarePackages.id, id))
  return row && !row.deletedAt ? row : null
}

/** Name and id only: for the document editor's "which packages?" picker. */
export async function listPackageOptions(): Promise<{ id: string; name: string; platform: DownloadPlatform }[]> {
  const rows = await getDb()
    .select({ id: softwarePackages.id, name: softwarePackages.name, platform: softwarePackages.platform })
    .from(softwarePackages)
    .where(isNull(softwarePackages.deletedAt))
    .orderBy(asc(softwarePackages.position), asc(softwarePackages.name))
  return rows
}

export async function listPackageReleases(packageId: string) {
  const rows = await getDb()
    .select()
    .from(softwareReleases)
    .where(eq(softwareReleases.packageId, packageId))
    .orderBy(desc(softwareReleases.publishedAt))
    .limit(50)
  return rows.map((row) => ({
    id: row.id,
    version: row.version,
    fileFormat: row.fileFormat,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    releaseDate: row.releaseDate,
    releaseNotes: row.releaseNotes,
    publishedAt: row.publishedAt.toISOString(),
    supersededAt: row.supersededAt ? row.supersededAt.toISOString() : null,
  }))
}

// ── Writes ──────────────────────────────────────────────────────────────────

export async function createSoftwarePackage(admin: AdminContext, input: SoftwarePackageData): Promise<string> {
  const data = softwarePackageInputSchema.parse(input)
  try {
    return await getDb().transaction(async (tx) => {
      const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${softwarePackages.position}), -1) + 1` }).from(softwarePackages)
      const [row] = await tx
        .insert(softwarePackages)
        .values({ ...columns(data), position: next, createdById: admin.user.id, updatedById: admin.user.id })
        .returning()
      await syncMedia(tx, row)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "software_package.created",
        entityType: "software_package",
        entityId: row.id,
        summary: `Created software package draft "${row.name}"`,
      })
      return row.id
    })
  } catch (error) {
    rethrowSlugConflict(error, "software package")
  }
}

export async function updateSoftwarePackage(
  admin: AdminContext,
  id: string,
  input: SoftwarePackageData,
  expectedUpdatedAt?: string
): Promise<void> {
  const data = softwarePackageInputSchema.parse(input)
  try {
    await getDb().transaction(async (tx) => {
      const [existing] = await tx.select().from(softwarePackages).where(eq(softwarePackages.id, id)).for("update")
      if (!existing || existing.deletedAt) throw new ActionError("not_found", "This software package no longer exists.")
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new ActionError("conflict", "This package was changed by someone else after you opened it. Reload to continue.")
      }
      const next = columns(data)
      const [row] = await tx
        .update(softwarePackages)
        .set({ ...next, updatedAt: new Date(), updatedById: admin.user.id })
        .where(eq(softwarePackages.id, id))
        .returning()
      await syncMedia(tx, row)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "software_package.updated",
        entityType: "software_package",
        entityId: id,
        summary: `Saved draft of "${row.name}"`,
        metadata: { fields: changedFields(existing as unknown as Record<string, unknown>, next) },
      })
    })
  } catch (error) {
    rethrowSlugConflict(error, "software package")
  }
}

/** The snapshot the public site reads. Pure: no database, so it is testable. */
export function buildPackageSnapshot(
  data: SoftwarePackageData,
  category: { key: string; label: string } | null,
  redirectFrom: string[]
): PublishedSoftwarePackage {
  return {
    id: data.id ?? "",
    slug: data.slug,
    name: data.name,
    summary: data.summary,
    description: data.description,
    platform: data.platform,
    categoryKey: category?.key ?? "",
    categoryLabel: category?.label ?? "",
    version: data.version,
    fileFormat: data.fileFormat,
    fileName: data.fileName,
    fileSizeBytes: data.fileSizeBytes,
    releaseDate: data.releaseDate,
    fileUpdatedAt: data.fileUpdatedAt,
    systemRequirements: data.systemRequirements,
    releaseNotes: data.releaseNotes,
    installationNotes: data.installationNotes,
    iconImageId: data.iconImageId,
    visibility: data.visibility,
    isLatest: true,
    downloadUrl: data.driveFileId ? driveFileDownloadUrl(data.driveFileId) : "",
    viewUrl: data.driveFileId ? driveFileViewUrl(data.driveFileId) : "",
    folderUrl: data.driveFolderId ? driveFolderUrl(data.driveFolderId) : "",
    redirectFrom,
  }
}

export async function publishSoftwarePackage(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(softwarePackages).where(eq(softwarePackages.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This software package no longer exists.")
    const data = softwarePackageInputSchema.parse(packageToInput(row))
    throwIfErrors(softwarePackageRequiredErrors(data), "Complete the required fields before publishing.")

    const [category] = data.categoryId
      ? await tx
          .select({ key: downloadCategories.key, label: downloadCategories.label })
          .from(downloadCategories)
          .where(eq(downloadCategories.id, data.categoryId))
      : [null]

    const previous = row.publishedData as PublishedSoftwarePackage | null
    const slugChangedFrom = row.publishedSlug && row.publishedSlug !== data.slug ? row.publishedSlug : null
    const redirectFrom = [...new Set([...(previous?.redirectFrom ?? []), ...(slugChangedFrom ? [slugChangedFrom] : [])])].filter(
      (slug) => slug !== data.slug
    )
    const snapshot = buildPackageSnapshot({ ...data, id: row.id }, category ?? null, redirectFrom)

    const now = new Date()
    const [updated] = await tx
      .update(softwarePackages)
      .set({
        status: "published",
        publishedSlug: data.slug,
        publishedData: snapshot as unknown as Record<string, unknown>,
        publishedAt: now,
        isLatest: true,
        updatedAt: now,
        updatedById: admin.user.id,
      })
      .where(eq(softwarePackages.id, id))
      .returning()

    await recordRelease(tx, admin, updated, now)

    const revision = await createRevision(tx, {
      entityType: "software_package",
      entityId: id,
      kind: "publish",
      summary: `Published "${data.name}"`,
      snapshot: snapshot as unknown as Record<string, unknown>,
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "software_package.published",
      entityType: "software_package",
      entityId: id,
      summary: `Published "${data.name}"${data.version ? ` ${data.version}` : ""} (revision ${revision})`,
      metadata: { visibility: data.visibility, scheduledFor: data.publishFrom },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloads])
}

/**
 * Opens a release row when what is on offer has actually changed.
 *
 * "Changed" means the version, the file, its size or its format — not the
 * description, which an administrator may reword ten times without shipping
 * anything new. Republishing an unchanged package leaves the history alone,
 * so the release list stays a record of builds rather than of save clicks.
 */
async function recordRelease(tx: Executor, admin: AdminContext, row: PackageRow, now: Date): Promise<void> {
  const [current] = await tx
    .select()
    .from(softwareReleases)
    .where(and(eq(softwareReleases.packageId, row.id), isNull(softwareReleases.supersededAt)))
    .limit(1)

  const unchanged =
    current &&
    current.version === row.version &&
    current.driveFileId === row.driveFileId &&
    current.fileSizeBytes === row.fileSizeBytes &&
    current.fileFormat === row.fileFormat
  if (unchanged) return

  if (current) {
    await tx.update(softwareReleases).set({ supersededAt: now }).where(eq(softwareReleases.id, current.id))
  }
  await tx.insert(softwareReleases).values({
    packageId: row.id,
    version: row.version,
    fileFormat: row.fileFormat,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    driveFileId: row.driveFileId,
    releaseDate: row.releaseDate,
    releaseNotes: row.releaseNotes,
    publishedAt: now,
    publishedById: admin.user.id,
  })
}

export async function unpublishSoftwarePackage(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(softwarePackages).where(eq(softwarePackages.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This software package no longer exists.")
    if (row.status !== "published") throw new ActionError("invalid", "This package is not published.")
    const [updated] = await tx
      .update(softwarePackages)
      .set({ status: "draft", publishedSlug: null, publishedData: null, updatedAt: new Date(), updatedById: admin.user.id })
      .where(eq(softwarePackages.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "software_package.unpublished",
      entityType: "software_package",
      entityId: id,
      summary: `Unpublished "${row.name}" — it is no longer offered for download`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloads])
}

/**
 * Archives a package: withdrawn from the site, kept in the panel.
 *
 * Deliberately not a row deletion. A customer who downloaded build 2.1 last
 * March may still ask what it was, and the release history is only worth
 * keeping if the thing it hangs from survives.
 */
export async function archiveSoftwarePackage(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(softwarePackages).where(eq(softwarePackages.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This software package no longer exists.")
    const [updated] = await tx
      .update(softwarePackages)
      .set({
        status: "archived",
        publishedSlug: null,
        publishedData: null,
        isLatest: false,
        updatedAt: new Date(),
        updatedById: admin.user.id,
      })
      .where(eq(softwarePackages.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "software_package.archived",
      entityType: "software_package",
      entityId: id,
      summary: `Archived "${row.name}"`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloads])
}

export async function deleteSoftwarePackage(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(softwarePackages).where(eq(softwarePackages.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This software package no longer exists.")
    const [updated] = await tx
      .update(softwarePackages)
      .set({
        status: "archived",
        publishedSlug: null,
        publishedData: null,
        isLatest: false,
        deletedAt: new Date(),
        deletedById: admin.user.id,
        updatedAt: new Date(),
      })
      .where(eq(softwarePackages.id, id))
      .returning()
    await syncMedia(tx, updated)
    await recordAudit(tx, {
      actor: admin.actor,
      action: "software_package.deleted",
      entityType: "software_package",
      entityId: id,
      summary: `Deleted software package "${row.name}"`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloads])
}

export async function reorderSoftwarePackages(admin: AdminContext, ids: string[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const [position, id] of ids.entries()) await tx.update(softwarePackages).set({ position }).where(eq(softwarePackages.id, id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "software_package.reordered",
      entityType: "software_package",
      summary: `Reordered ${ids.length} software packages`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloads])
}

export async function restoreSoftwarePackageRevision(admin: AdminContext, id: string, revisionId: string): Promise<void> {
  const revision = await getRevision(revisionId)
  if (!revision || revision.entityType !== "software_package" || revision.entityId !== id) {
    throw new ActionError("not_found", "Revision not found.")
  }
  const snapshot = revision.snapshot as Record<string, unknown>
  const current = await getSoftwarePackage(id)
  if (!current) throw new ActionError("not_found", "This software package no longer exists.")
  // A snapshot carries built URLs, not the identifiers they were built from,
  // so the restorable fields are merged over the row rather than replacing it.
  const data = softwarePackageInputSchema.parse({
    ...packageToInput(current),
    name: snapshot.name,
    summary: snapshot.summary,
    description: snapshot.description,
    version: snapshot.version,
    fileFormat: snapshot.fileFormat,
    fileName: snapshot.fileName,
    fileSizeBytes: snapshot.fileSizeBytes,
    releaseDate: snapshot.releaseDate ?? null,
    systemRequirements: snapshot.systemRequirements ?? [],
    releaseNotes: snapshot.releaseNotes ?? "",
    installationNotes: snapshot.installationNotes ?? "",
  })
  await updateSoftwarePackage(admin, id, data)
  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "software_package.revision_restored",
    entityType: "software_package",
    entityId: id,
    summary: `Restored revision ${revision.revision} into the draft`,
  })
}

// ── Public reads ────────────────────────────────────────────────────────────

/**
 * A snapshot, with its addresses rebuilt from the row's own identifiers.
 *
 * ## Why the stored URLs are not used
 *
 * A snapshot is a record of the *content* that was published — the name, the
 * size, the wording somebody approved. The address is not content: it is a
 * detail of how this application talks to the host, and that detail changes.
 * It changed once already, when the download link moved off the endpoint that
 * showed Google's virus-scan page.
 *
 * Had the URL in the snapshot been authoritative, that one-line change would
 * have silently done nothing until every package was republished by hand —
 * the worst kind of bug, because the code is right and the site is wrong.
 * Deriving it on read means the identifier is the stored fact and the address
 * is always whatever today's code builds from it.
 */
function withId(row: {
  id: string
  data: Record<string, unknown> | null
  driveFileId?: string
  driveFolderId?: string
}): PublishedSoftwarePackage | null {
  if (!row.data) return null
  const snapshot = { ...(row.data as unknown as PublishedSoftwarePackage), id: row.id }
  if (row.driveFileId === undefined && row.driveFolderId === undefined) return snapshot
  return {
    ...snapshot,
    downloadUrl: row.driveFileId ? driveFileDownloadUrl(row.driveFileId) : "",
    viewUrl: row.driveFileId ? driveFileViewUrl(row.driveFileId) : "",
    folderUrl: row.driveFolderId ? driveFolderUrl(row.driveFolderId) : "",
  }
}

/**
 * Everything currently on offer, in display order.
 *
 * Scheduled rows are withheld until their moment arrives, and `internal` ones
 * never appear at all. Customer-only packages *are* returned — the page needs
 * to show that they exist and ask the visitor to sign in — but their download
 * URL is stripped unless the caller says the viewer is entitled to it.
 */
export async function readPublishedPackages(options: { entitled: boolean }): Promise<PublishedSoftwarePackage[]> {
  const rows = await getDb()
    .select({
      id: softwarePackages.id,
      data: softwarePackages.publishedData,
      driveFileId: softwarePackages.driveFileId,
      driveFolderId: softwarePackages.driveFolderId,
    })
    .from(softwarePackages)
    .where(
      whereAll([
        eq(softwarePackages.status, "published"),
        isNull(softwarePackages.deletedAt),
        or(isNull(softwarePackages.publishFrom), sql`${softwarePackages.publishFrom} <= now()`),
      ])
    )
    .orderBy(asc(softwarePackages.position), asc(softwarePackages.name))

  return rows
    .map(withId)
    .filter((item): item is PublishedSoftwarePackage => item !== null && item.visibility !== "internal")
    .map((item) => redactIfRestricted(item, options.entitled))
}

/**
 * Removes the addresses a viewer is not entitled to.
 *
 * The card still renders — name, platform, size, the fact that it exists —
 * because hiding a resource entirely leaves a customer unable to discover
 * what they should ask for. What goes is the link itself, so a restricted
 * package's URL is never in a public API response or a page's HTML.
 */
function redactIfRestricted(item: PublishedSoftwarePackage, entitled: boolean): PublishedSoftwarePackage {
  if (item.visibility === "public" || entitled) return item
  return { ...item, downloadUrl: "", viewUrl: "", folderUrl: "" }
}

export async function readPublishedPackageBySlug(slug: string, options: { entitled: boolean }): Promise<PublishedSoftwarePackage | null> {
  const [row] = await getDb()
    .select({
      id: softwarePackages.id,
      data: softwarePackages.publishedData,
      driveFileId: softwarePackages.driveFileId,
      driveFolderId: softwarePackages.driveFolderId,
    })
    .from(softwarePackages)
    .where(
      whereAll([
        eq(softwarePackages.publishedSlug, slug),
        eq(softwarePackages.status, "published"),
        isNull(softwarePackages.deletedAt),
        or(isNull(softwarePackages.publishFrom), sql`${softwarePackages.publishFrom} <= now()`),
      ])
    )
  const item = row ? withId(row) : null
  if (!item || item.visibility === "internal") return null
  return redactIfRestricted(item, options.entitled)
}

/**
 * The package behind a download request, with its visibility intact.
 *
 * Used by the link resolver, which must see the *unredacted* row in order to
 * decide whether to hand the address over. Everything else uses the readers
 * above, which redact.
 */
export async function readPackageForResolution(
  slug: string
): Promise<{ package: PublishedSoftwarePackage; visibility: ResourceVisibility } | null> {
  const [row] = await getDb()
    .select({
      id: softwarePackages.id,
      data: softwarePackages.publishedData,
      visibility: softwarePackages.visibility,
      driveFileId: softwarePackages.driveFileId,
      driveFolderId: softwarePackages.driveFolderId,
    })
    .from(softwarePackages)
    .where(
      whereAll([
        eq(softwarePackages.publishedSlug, slug),
        eq(softwarePackages.status, "published"),
        isNull(softwarePackages.deletedAt),
        or(isNull(softwarePackages.publishFrom), sql`${softwarePackages.publishFrom} <= now()`),
      ])
    )
  const item = row ? withId(row) : null
  if (!item || row!.visibility === "internal") return null
  return { package: item, visibility: row!.visibility }
}

/** The draft, as the public page would render it. Preview and live preview. */
export async function readPackageForPreview(id: string): Promise<PublishedSoftwarePackage | null> {
  const row = await getSoftwarePackage(id)
  if (!row) return null
  const [category] = row.categoryId
    ? await getDb()
        .select({ key: downloadCategories.key, label: downloadCategories.label })
        .from(downloadCategories)
        .where(eq(downloadCategories.id, row.categoryId))
    : [null]
  return buildPackageSnapshot(packageToInput(row), category ?? null, [])
}

export async function readPackageDraftBySlug(slug: string): Promise<PublishedSoftwarePackage | null> {
  const [row] = await getDb()
    .select({ id: softwarePackages.id })
    .from(softwarePackages)
    .where(whereAll([eq(softwarePackages.slug, slug), isNull(softwarePackages.deletedAt)]))
  return row ? readPackageForPreview(row.id) : null
}

export async function findPackageRedirect(slug: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ slug: softwarePackages.publishedSlug })
    .from(softwarePackages)
    .where(
      whereAll([
        eq(softwarePackages.status, "published"),
        isNull(softwarePackages.deletedAt),
        sql`${softwarePackages.publishedData}->'redirectFrom' ? ${slug}`,
      ])
    )
    .limit(1)
  return row?.slug ?? null
}

/**
 * The two packages the owner supplied, with the metadata verified against
 * Google Drive itself on 12 December 2026.
 *
 * Seeded rather than hard-coded into a page, so the owner edits them in the
 * panel like everything else. Only facts Drive actually reports are filled
 * in: there is no version, no release date and no stated system requirement,
 * because the business has not published any, and a seeded "Version 1.0"
 * would be a number somebody would later have to disprove.
 */
export async function ensureDownloadPackageRows(executor: Executor, actorId: string): Promise<number> {
  const [existing] = await executor.select({ total: count() }).from(softwarePackages)
  if ((existing?.total ?? 0) > 0) return 0

  const categories = await executor.select({ id: downloadCategories.id, key: downloadCategories.key }).from(downloadCategories)
  const categoryId = (key: string) => categories.find((row) => row.key === key)?.id ?? null

  const seeds: { data: Omit<SoftwarePackageData, "id">; categoryKey: string }[] = [
    {
      categoryKey: "windows-software",
      data: {
        name: "For Windows",
        slug: "for-windows",
        summary: "The Windows installation package, supplied by Saraswati Technologies as a ZIP archive.",
        description: "",
        platform: "windows",
        categoryId: null,
        version: "",
        fileFormat: "ZIP",
        fileName: "For Windows.ZIP",
        fileSizeBytes: 586_596_001,
        releaseDate: null,
        fileUpdatedAt: "2026-12-12T08:32:34.139Z",
        systemRequirements: [],
        releaseNotes: "",
        installationNotes: "",
        driveFileId: "1Zbxj0vvtW85HZyNl5Dwu5RAW7yr61Tne",
        driveFolderId: "1c9hfV8X6mAFxSD6Pg7T-ok3kulLt8gPi",
        iconImageId: null,
        visibility: "public",
        publishFrom: null,
      },
    },
    {
      categoryKey: "macos-software",
      data: {
        name: "For Mac",
        slug: "for-mac",
        summary: "The macOS installation package, supplied by Saraswati Technologies as a RAR archive.",
        description: "",
        platform: "macos",
        categoryId: null,
        version: "",
        fileFormat: "RAR",
        fileName: "For Mac.rar",
        fileSizeBytes: 658_668_199,
        releaseDate: null,
        fileUpdatedAt: "2026-12-12T08:32:59.323Z",
        systemRequirements: [],
        releaseNotes: "",
        installationNotes: "",
        driveFileId: "1VrIjRddY5BS-Rhok9aIEEmMA574mtZdy",
        driveFolderId: "1c9hfV8X6mAFxSD6Pg7T-ok3kulLt8gPi",
        iconImageId: null,
        visibility: "public",
        publishFrom: null,
      },
    },
  ]

  const now = new Date()
  for (const [position, seed] of seeds.entries()) {
    const data = softwarePackageInputSchema.parse({ ...seed.data, categoryId: categoryId(seed.categoryKey) })
    const category = categories.find((row) => row.key === seed.categoryKey)
    const [row] = await executor
      .insert(softwarePackages)
      .values({ ...columns(data), position, createdById: actorId, updatedById: actorId })
      .returning()
    const snapshot = buildPackageSnapshot(
      { ...data, id: row.id },
      category ? { key: seed.categoryKey, label: seed.categoryKey === "windows-software" ? "Windows Software" : "macOS Software" } : null,
      []
    )
    await executor
      .update(softwarePackages)
      .set({
        status: "published",
        publishedSlug: data.slug,
        publishedData: snapshot as unknown as Record<string, unknown>,
        publishedAt: now,
      })
      .where(eq(softwarePackages.id, row.id))
    await executor.insert(softwareReleases).values({
      packageId: row.id,
      version: data.version,
      fileFormat: data.fileFormat,
      fileName: data.fileName,
      fileSizeBytes: data.fileSizeBytes,
      driveFileId: data.driveFileId,
      releaseDate: data.releaseDate,
      publishedAt: now,
      publishedById: actorId,
    })
  }
  return seeds.length
}

/** Package names by id, for the admin document editor and the public guide cards. */
export async function readPackageNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  const rows = await getDb()
    .select({ id: softwarePackages.id, name: softwarePackages.name })
    .from(softwarePackages)
    .where(inArray(softwarePackages.id, ids))
  return new Map(rows.map((row) => [row.id, row.name]))
}
