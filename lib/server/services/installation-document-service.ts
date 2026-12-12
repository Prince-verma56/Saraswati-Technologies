import "server-only"
import { createHash, randomUUID } from "node:crypto"
import { asc, count, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm"
import {
  installationDocumentInputSchema,
  installationDocumentRequiredErrors,
  type InstallationDocumentData,
} from "@/lib/admin/validation/downloads"
import { driveFilePreviewUrl, driveFileViewUrl } from "@/lib/downloads/drive"
import type { DownloadPlatform, ResourceVisibility } from "@/lib/downloads/format"
import { changedFields, recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { adminUsers, documentPackageLinks, downloadCategories, installationDocuments } from "../db/schema"
import { DocumentValidationError, validateDocumentUpload } from "../downloads/pdf-validation"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import { getStorage } from "../storage"
import type { AdminContext } from "../auth/guards"
import { likeTerm, rethrowSlugConflict, throwIfErrors, whereAll, type ListParams } from "./editorial-shared"
import { createRevision } from "./revisions"

/**
 * Installation guides and the other documents of the resource library.
 *
 * ## Two sources, one record
 *
 * A guide's bytes are either in our own storage (uploaded, served through a
 * route that applies the access check) or in an approved Drive file (served
 * by Drive, previewed in its viewer). The row says which, and the rest of the
 * application asks the row rather than guessing from whether a field is empty.
 *
 * ## The review gate
 *
 * A remote-desktop login guide is precisely the kind of document that carries
 * one customer's host name, user name and password in a screenshot. So a
 * document cannot reach `public` or `customers` visibility until a named
 * administrator has recorded that they read the whole thing and it carries
 * none of that — and *replacing the file clears that record*, because the
 * confirmation was about the old bytes.
 */

type DocumentRow = typeof installationDocuments.$inferSelect

export interface PublishedInstallationDocument {
  id: string
  slug: string
  title: string
  description: string
  categoryKey: string
  categoryLabel: string
  platforms: DownloadPlatform[]
  source: "upload" | "drive"
  fileName: string
  fileSizeBytes: number
  pageCount: number | null
  documentUpdatedAt: string | null
  visibility: ResourceVisibility
  /** Our own delivery path, for an uploaded document. Empty for a Drive one. */
  filePath: string
  /** Drive's embeddable viewer and its own page. Empty for an uploaded one. */
  previewUrl: string
  viewUrl: string
  packageIds: string[]
  redirectFrom: string[]
}

/** Where an uploaded document is served from. Versioned, so replacing busts caches. */
export function documentFilePath(row: { id: string; fileVersion: number; fileName: string }): string {
  return `/api/downloads/documents/${row.id}/${row.fileVersion}/${encodeURIComponent(row.fileName || "document.pdf")}`
}

export function documentToInput(row: DocumentRow, packageIds: string[]): InstallationDocumentData {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    categoryId: row.categoryId,
    platforms: row.platforms as DownloadPlatform[],
    source: row.source,
    driveFileId: row.driveFileId,
    packageIds,
    pageCount: row.pageCount,
    documentUpdatedAt: row.documentUpdatedAt,
    visibility: row.visibility,
    securityReviewed: Boolean(row.securityReviewedAt),
    securityReviewNote: row.securityReviewNote,
    publishFrom: row.publishFrom ? row.publishFrom.toISOString() : null,
  }
}

/** The columns a save owns. The file fields are owned by the upload route alone. */
function columns(data: InstallationDocumentData) {
  return {
    title: data.title,
    slug: data.slug,
    description: data.description,
    categoryId: data.categoryId,
    platforms: data.platforms,
    source: data.source,
    driveFileId: data.driveFileId,
    pageCount: data.pageCount,
    documentUpdatedAt: data.documentUpdatedAt,
    visibility: data.visibility,
    securityReviewNote: data.securityReviewNote,
    publishFrom: data.publishFrom ? new Date(data.publishFrom) : null,
  }
}

async function syncPackageLinks(tx: Executor, documentId: string, packageIds: string[]): Promise<void> {
  await tx.delete(documentPackageLinks).where(eq(documentPackageLinks.documentId, documentId))
  const unique = [...new Set(packageIds)]
  if (unique.length === 0) return
  await tx
    .insert(documentPackageLinks)
    .values(unique.map((packageId) => ({ documentId, packageId })))
    .onConflictDoNothing()
}

async function readPackageLinks(executor: Executor, documentId: string): Promise<string[]> {
  const rows = await executor
    .select({ packageId: documentPackageLinks.packageId })
    .from(documentPackageLinks)
    .where(eq(documentPackageLinks.documentId, documentId))
  return rows.map((row) => row.packageId)
}

// ── Admin reads ─────────────────────────────────────────────────────────────

export async function listInstallationDocuments(params: ListParams) {
  const db = getDb()
  const where = whereAll([
    isNull(installationDocuments.deletedAt),
    params.q ? or(ilike(installationDocuments.title, likeTerm(params.q)), ilike(installationDocuments.fileName, likeTerm(params.q))) : undefined,
    params.status === "draft" || params.status === "published" || params.status === "archived"
      ? eq(installationDocuments.status, params.status)
      : undefined,
  ])
  const order =
    params.sort === "title"
      ? [asc(installationDocuments.title)]
      : params.sort === "updated"
        ? [desc(installationDocuments.updatedAt)]
        : [asc(installationDocuments.position), asc(installationDocuments.title)]

  const [rows, [totals]] = await Promise.all([
    db
      .select({ row: installationDocuments, updatedByName: adminUsers.name, categoryLabel: downloadCategories.label })
      .from(installationDocuments)
      .leftJoin(adminUsers, eq(adminUsers.id, installationDocuments.updatedById))
      .leftJoin(downloadCategories, eq(downloadCategories.id, installationDocuments.categoryId))
      .where(where)
      .orderBy(...order)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ total: count() }).from(installationDocuments).where(where),
  ])

  return {
    total: totals?.total ?? 0,
    items: rows.map(({ row, updatedByName, categoryLabel }) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      source: row.source,
      fileName: row.fileName,
      fileSizeBytes: row.fileSizeBytes,
      pageCount: row.pageCount,
      visibility: row.visibility,
      categoryLabel: categoryLabel ?? "",
      status: row.status,
      /** True when there is nothing to serve: no upload and no Drive link. */
      awaitingFile: row.source === "upload" ? row.storageKey === "" : row.driveFileId === "",
      securityReviewed: Boolean(row.securityReviewedAt),
      hasUnpublishedChanges: row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt),
      updatedAt: row.updatedAt.toISOString(),
      updatedByName,
    })),
  }
}

export async function getInstallationDocument(id: string) {
  const [row] = await getDb().select().from(installationDocuments).where(eq(installationDocuments.id, id))
  if (!row || row.deletedAt) return null
  return { row, packageIds: await readPackageLinks(getDb(), id) }
}

// ── Writes ──────────────────────────────────────────────────────────────────

export async function createInstallationDocument(admin: AdminContext, input: InstallationDocumentData): Promise<string> {
  const data = installationDocumentInputSchema.parse(input)
  try {
    return await getDb().transaction(async (tx) => {
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${installationDocuments.position}), -1) + 1` })
        .from(installationDocuments)
      const [row] = await tx
        .insert(installationDocuments)
        .values({
          ...columns(data),
          position: next,
          createdById: admin.user.id,
          updatedById: admin.user.id,
          ...(data.securityReviewed ? { securityReviewedAt: new Date(), securityReviewedById: admin.user.id } : {}),
        })
        .returning()
      await syncPackageLinks(tx, row.id, data.packageIds)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "installation_document.created",
        entityType: "installation_document",
        entityId: row.id,
        summary: `Created guide draft "${row.title}"`,
      })
      return row.id
    })
  } catch (error) {
    rethrowSlugConflict(error, "guide")
  }
}

export async function updateInstallationDocument(
  admin: AdminContext,
  id: string,
  input: InstallationDocumentData,
  expectedUpdatedAt?: string
): Promise<void> {
  const data = installationDocumentInputSchema.parse(input)
  try {
    await getDb().transaction(async (tx) => {
      const [existing] = await tx.select().from(installationDocuments).where(eq(installationDocuments.id, id)).for("update")
      if (!existing || existing.deletedAt) throw new ActionError("not_found", "This guide no longer exists.")
      if (expectedUpdatedAt && existing.updatedAt.toISOString() !== expectedUpdatedAt) {
        throw new ActionError("conflict", "This guide was changed by someone else after you opened it. Reload to continue.")
      }
      const next = columns(data)
      // The confirmation is a statement by a person about a file, so it is
      // stamped with who and when — and withdrawn the moment it is unticked.
      const review = data.securityReviewed
        ? existing.securityReviewedAt
          ? {}
          : { securityReviewedAt: new Date(), securityReviewedById: admin.user.id }
        : { securityReviewedAt: null, securityReviewedById: null }

      const [row] = await tx
        .update(installationDocuments)
        .set({ ...next, ...review, updatedAt: new Date(), updatedById: admin.user.id })
        .where(eq(installationDocuments.id, id))
        .returning()
      await syncPackageLinks(tx, id, data.packageIds)
      await recordAudit(tx, {
        actor: admin.actor,
        action: "installation_document.updated",
        entityType: "installation_document",
        entityId: id,
        summary: `Saved draft of "${row.title}"`,
        metadata: { fields: changedFields(existing as unknown as Record<string, unknown>, next), visibility: data.visibility },
      })
    })
  } catch (error) {
    rethrowSlugConflict(error, "guide")
  }
}

/**
 * Stores a PDF and attaches it to a document, replacing whatever was there.
 *
 * The previous file is deleted only after the row has been updated, so a
 * failure between the two leaves an orphaned object rather than a record
 * pointing at nothing. Replacing the file clears the security confirmation:
 * the administrator vouched for bytes that are no longer the ones on offer.
 */
export async function attachDocumentFile(
  admin: AdminContext,
  id: string,
  file: { buffer: Buffer; declaredType: string; fileName: string }
): Promise<{ pageCount: number; advisories: string[] }> {
  const existing = await getInstallationDocument(id)
  if (!existing) throw new ActionError("not_found", "This guide no longer exists.")

  let validated
  try {
    validated = await validateDocumentUpload(file.buffer, file.declaredType)
  } catch (error) {
    if (error instanceof DocumentValidationError) throw new ActionError("invalid", error.message, { file: [error.message] })
    throw error
  }

  const now = new Date()
  const key = `documents/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.pdf`
  await getStorage().put(key, validated.buffer, "application/pdf")

  const previousKey = existing.row.storageKey
  const safeName = file.fileName.replace(/[^\w.() -]+/g, "_").slice(0, 200) || "guide.pdf"

  await getDb().transaction(async (tx) => {
    await tx
      .update(installationDocuments)
      .set({
        source: "upload",
        storageKey: key,
        fileName: safeName,
        fileSizeBytes: validated.buffer.length,
        checksum: createHash("sha256").update(validated.buffer).digest("hex"),
        fileVersion: existing.row.fileVersion + 1,
        pageCount: validated.pageCount,
        // A new file is a new thing to read. The old confirmation does not carry over.
        securityReviewedAt: null,
        securityReviewedById: null,
        updatedAt: now,
        updatedById: admin.user.id,
      })
      .where(eq(installationDocuments.id, id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "installation_document.file_replaced",
      entityType: "installation_document",
      entityId: id,
      summary: `Uploaded "${safeName}" (${validated.pageCount} pages) to "${existing.row.title}"`,
      metadata: { pageCount: validated.pageCount, advisories: validated.advisories },
    })
  })

  if (previousKey) await getStorage().delete(previousKey).catch((error) => console.error("[downloads] old document cleanup failed", error))
  await invalidatePublicContent([CACHE_TAGS.downloadDocuments])
  return { pageCount: validated.pageCount, advisories: validated.advisories }
}

export function buildDocumentSnapshot(
  row: DocumentRow,
  packageIds: string[],
  category: { key: string; label: string } | null,
  redirectFrom: string[]
): PublishedInstallationDocument {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    categoryKey: category?.key ?? "",
    categoryLabel: category?.label ?? "",
    platforms: row.platforms as DownloadPlatform[],
    source: row.source,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    pageCount: row.pageCount,
    documentUpdatedAt: row.documentUpdatedAt,
    visibility: row.visibility,
    filePath: row.source === "upload" && row.storageKey ? documentFilePath(row) : "",
    previewUrl: row.source === "drive" && row.driveFileId ? driveFilePreviewUrl(row.driveFileId) : "",
    viewUrl: row.source === "drive" && row.driveFileId ? driveFileViewUrl(row.driveFileId) : "",
    packageIds,
    redirectFrom,
  }
}

export async function publishInstallationDocument(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(installationDocuments).where(eq(installationDocuments.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This guide no longer exists.")
    const packageIds = await readPackageLinks(tx, id)
    const data = installationDocumentInputSchema.parse(documentToInput(row, packageIds))

    /**
     * The review gate is checked first, and on its own.
     *
     * It is also one of the publish-time required fields — the editor needs
     * it in that list to show the hint — but folding it into the generic
     * "complete the required fields" message would bury the one refusal on
     * this screen that is about somebody's credentials rather than a blank
     * box. It gets its own sentence, which says what to do.
     */
    if (data.visibility !== "internal" && !row.securityReviewedAt) {
      throw new ActionError(
        "invalid",
        "This guide has not been confirmed as free of customer-specific access details. Read it through and tick the confirmation before publishing.",
        { securityReviewed: ["Required before a guide leaves the admin panel."] }
      )
    }

    throwIfErrors(installationDocumentRequiredErrors(data), "Complete the required fields before publishing.")

    // Only this layer can see whether a file actually arrived.
    if (data.source === "upload" && !row.storageKey) {
      throw new ActionError("invalid", "Upload the PDF before publishing.", { file: ["No file has been uploaded yet."] })
    }

    const [category] = row.categoryId
      ? await tx.select({ key: downloadCategories.key, label: downloadCategories.label }).from(downloadCategories).where(eq(downloadCategories.id, row.categoryId))
      : [null]

    const previous = row.publishedData as PublishedInstallationDocument | null
    const slugChangedFrom = row.publishedSlug && row.publishedSlug !== row.slug ? row.publishedSlug : null
    const redirectFrom = [...new Set([...(previous?.redirectFrom ?? []), ...(slugChangedFrom ? [slugChangedFrom] : [])])].filter(
      (slug) => slug !== row.slug
    )
    const snapshot = buildDocumentSnapshot(row, packageIds, category ?? null, redirectFrom)

    const now = new Date()
    await tx
      .update(installationDocuments)
      .set({
        status: "published",
        publishedSlug: row.slug,
        publishedData: snapshot as unknown as Record<string, unknown>,
        publishedAt: now,
        updatedAt: now,
        updatedById: admin.user.id,
      })
      .where(eq(installationDocuments.id, id))

    const revision = await createRevision(tx, {
      entityType: "installation_document",
      entityId: id,
      kind: "publish",
      summary: `Published "${row.title}"`,
      snapshot: snapshot as unknown as Record<string, unknown>,
      actor: { id: admin.user.id, name: admin.user.name },
    })
    await recordAudit(tx, {
      actor: admin.actor,
      action: "installation_document.published",
      entityType: "installation_document",
      entityId: id,
      summary: `Published "${row.title}" at ${data.visibility} visibility (revision ${revision})`,
      metadata: { visibility: data.visibility, source: data.source, reviewedAt: row.securityReviewedAt },
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloadDocuments])
}

export async function unpublishInstallationDocument(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(installationDocuments).where(eq(installationDocuments.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This guide no longer exists.")
    if (row.status !== "published") throw new ActionError("invalid", "This guide is not published.")
    await tx
      .update(installationDocuments)
      .set({ status: "draft", publishedSlug: null, publishedData: null, updatedAt: new Date(), updatedById: admin.user.id })
      .where(eq(installationDocuments.id, id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "installation_document.unpublished",
      entityType: "installation_document",
      entityId: id,
      summary: `Unpublished "${row.title}"`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloadDocuments])
}

export async function deleteInstallationDocument(admin: AdminContext, id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(installationDocuments).where(eq(installationDocuments.id, id)).for("update")
    if (!row || row.deletedAt) throw new ActionError("not_found", "This guide no longer exists.")
    await tx
      .update(installationDocuments)
      .set({
        status: "archived",
        publishedSlug: null,
        publishedData: null,
        deletedAt: new Date(),
        deletedById: admin.user.id,
        updatedAt: new Date(),
      })
      .where(eq(installationDocuments.id, id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "installation_document.deleted",
      entityType: "installation_document",
      entityId: id,
      summary: `Deleted guide "${row.title}"`,
    })
  })
  // The stored file is kept. A deleted record is recoverable from the audit
  // trail and the object; a deleted object is not recoverable from anything.
  await invalidatePublicContent([CACHE_TAGS.downloadDocuments])
}

export async function reorderInstallationDocuments(admin: AdminContext, ids: string[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(installationDocuments).set({ position }).where(eq(installationDocuments.id, id))
    }
    await recordAudit(tx, {
      actor: admin.actor,
      action: "installation_document.reordered",
      entityType: "installation_document",
      summary: `Reordered ${ids.length} guides`,
    })
  })
  await invalidatePublicContent([CACHE_TAGS.downloadDocuments])
}

// ── Public reads ────────────────────────────────────────────────────────────

function withId(row: { id: string; data: Record<string, unknown> | null }): PublishedInstallationDocument | null {
  return row.data ? ({ ...(row.data as unknown as PublishedInstallationDocument), id: row.id } as PublishedInstallationDocument) : null
}

/**
 * Guides currently on offer.
 *
 * `internal` never leaves.
 *
 * ## Why a restricted guide keeps its path but loses its Drive link
 *
 * These two addresses are not the same kind of thing. `/api/downloads/…` is
 * guarded: every request through it re-reads the row and re-checks the
 * session, so publishing the path costs nothing — it is a door, not a key.
 * A Drive "anyone with the link" URL *is* the key, and once it is in a page
 * it is out for good. So the path stays and the Drive address goes.
 *
 * It also means a signed-in customer's restricted guide opens without this
 * reader ever having to know who they are, which is what keeps the cache
 * shared and correct.
 */
export async function readPublishedDocuments(options: { entitled: boolean }): Promise<PublishedInstallationDocument[]> {
  const rows = await getDb()
    .select({ id: installationDocuments.id, data: installationDocuments.publishedData })
    .from(installationDocuments)
    .where(
      whereAll([
        eq(installationDocuments.status, "published"),
        isNull(installationDocuments.deletedAt),
        or(isNull(installationDocuments.publishFrom), sql`${installationDocuments.publishFrom} <= now()`),
      ])
    )
    .orderBy(asc(installationDocuments.position), asc(installationDocuments.title))

  return rows
    .map(withId)
    .filter((item): item is PublishedInstallationDocument => item !== null && item.visibility !== "internal")
    .map((item) => (item.visibility === "public" || options.entitled ? item : { ...item, previewUrl: "", viewUrl: "" }))
}

/**
 * What the delivery route needs: where the bytes are and who may have them.
 *
 * Deliberately reads the live row rather than the published snapshot, so
 * unpublishing a guide stops it being served immediately rather than at the
 * next cache expiry.
 */
export async function readDocumentForDelivery(id: string): Promise<{
  id: string
  title: string
  storageKey: string
  fileName: string
  fileVersion: number
  visibility: ResourceVisibility
  status: string
  source: "upload" | "drive"
  driveFileId: string
  published: boolean
} | null> {
  const [row] = await getDb().select().from(installationDocuments).where(eq(installationDocuments.id, id))
  if (!row || row.deletedAt) return null
  return {
    id: row.id,
    title: row.title,
    storageKey: row.storageKey,
    fileName: row.fileName,
    fileVersion: row.fileVersion,
    visibility: row.visibility,
    status: row.status,
    source: row.source,
    driveFileId: row.driveFileId,
    published: row.status === "published" && (!row.publishFrom || row.publishFrom <= new Date()),
  }
}

export async function readDocumentForPreview(id: string): Promise<PublishedInstallationDocument | null> {
  const found = await getInstallationDocument(id)
  if (!found) return null
  const [category] = found.row.categoryId
    ? await getDb()
        .select({ key: downloadCategories.key, label: downloadCategories.label })
        .from(downloadCategories)
        .where(eq(downloadCategories.id, found.row.categoryId))
    : [null]
  return buildDocumentSnapshot(found.row, found.packageIds, category ?? null, [])
}

/** Guides attached to the given packages, for the "installation guide" link on a card. */
export async function readDocumentsForPackages(packageIds: string[]): Promise<Map<string, string[]>> {
  if (packageIds.length === 0) return new Map()
  const rows = await getDb()
    .select({ packageId: documentPackageLinks.packageId, documentId: documentPackageLinks.documentId })
    .from(documentPackageLinks)
    .where(inArray(documentPackageLinks.packageId, packageIds))
  const byPackage = new Map<string, string[]>()
  for (const row of rows) byPackage.set(row.packageId, [...(byPackage.get(row.packageId) ?? []), row.documentId])
  return byPackage
}
