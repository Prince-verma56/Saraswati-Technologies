import "server-only"
import { randomUUID } from "node:crypto"
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { mediaUrl, type MediaCategory, type MediaSummary } from "@/lib/admin/validation/media"
import { recordAudit } from "../audit"
import { CACHE_TAGS, invalidateCacheTags } from "../cache"
import { getDb, type Executor } from "../db/client"
import { mediaAssets, mediaUsages } from "../db/schema"
import { getEnv } from "../env"
import { ActionError } from "../errors"
import { MediaValidationError, processUpload } from "../media-validation"
import { getStorage } from "../storage"
import { sha256 } from "../auth/crypto"
import type { AdminContext } from "../auth/guards"

type AssetRow = typeof mediaAssets.$inferSelect

export function toMediaSummary(asset: AssetRow, usageCount = 0): MediaSummary {
  return {
    id: asset.id,
    url: mediaUrl(asset),
    displayName: asset.displayName,
    fileName: asset.fileName,
    altText: asset.altText,
    mimeType: asset.mimeType,
    width: asset.width,
    height: asset.height,
    sizeBytes: asset.sizeBytes,
    category: asset.category,
    provider: asset.provider,
    usageCount,
    updatedAt: asset.updatedAt.toISOString(),
  }
}

export interface MediaListQuery {
  q?: string
  category?: MediaCategory
  sort?: "newest" | "oldest" | "name"
  page: number
  pageSize: number
  missingAlt?: boolean
}

export async function listMedia(query: MediaListQuery): Promise<{ items: MediaSummary[]; total: number }> {
  const db = getDb()
  const conditions: SQL[] = []
  if (query.q) {
    const term = `%${query.q.replace(/[%_\\]/g, "\\$&")}%`
    conditions.push(or(ilike(mediaAssets.displayName, term), ilike(mediaAssets.fileName, term), ilike(mediaAssets.altText, term))!)
  }
  if (query.category) conditions.push(eq(mediaAssets.category, query.category))
  if (query.missingAlt) conditions.push(eq(mediaAssets.altText, ""))
  const where = conditions.length ? and(...conditions) : undefined
  const order =
    query.sort === "oldest" ? asc(mediaAssets.createdAt) : query.sort === "name" ? asc(mediaAssets.displayName) : desc(mediaAssets.createdAt)

  const usage = db
    .select({ mediaId: mediaUsages.mediaId, usageCount: count().as("usage_count") })
    .from(mediaUsages)
    .groupBy(mediaUsages.mediaId)
    .as("usage")

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ asset: mediaAssets, usageCount: usage.usageCount })
      .from(mediaAssets)
      .leftJoin(usage, eq(usage.mediaId, mediaAssets.id))
      .where(where)
      .orderBy(order, asc(mediaAssets.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ total: count() }).from(mediaAssets).where(where),
  ])
  return { items: rows.map((row) => toMediaSummary(row.asset, Number(row.usageCount ?? 0))), total }
}

export async function getMediaDetail(id: string) {
  if (!UUID_PATTERN.test(id)) return null
  const db = getDb()
  const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id))
  if (!asset) return null
  const usages = await db.select().from(mediaUsages).where(eq(mediaUsages.mediaId, id)).orderBy(asc(mediaUsages.entityType))
  return { asset: toMediaSummary(asset, usages.length), usages }
}

export async function getMediaSummaries(ids: string[]): Promise<Map<string, MediaSummary>> {
  const valid = [...new Set(ids.filter((id) => UUID_PATTERN.test(id)))]
  if (valid.length === 0) return new Map()
  const rows = await getDb().select().from(mediaAssets).where(inArray(mediaAssets.id, valid))
  return new Map(rows.map((row) => [row.id, toMediaSummary(row)]))
}

/**
 * Upload pipeline: validate and normalise the bytes, write them through the
 * storage adapter, then record metadata. If the database insert fails the
 * stored object is removed again, so no orphaned files remain.
 */
export async function uploadMedia(
  admin: AdminContext,
  file: File,
  fields: { altText: string; category: MediaCategory; displayName?: string }
): Promise<MediaSummary> {
  const maxBytes = getEnv().MEDIA_MAX_UPLOAD_MB * 1024 * 1024
  if (file.size > maxBytes) throw new ActionError("invalid", `The file is larger than ${getEnv().MEDIA_MAX_UPLOAD_MB} MB.`)
  let processed
  try {
    processed = await processUpload(Buffer.from(await file.arrayBuffer()), file.type, maxBytes)
  } catch (error) {
    if (error instanceof MediaValidationError) throw new ActionError("invalid", error.message)
    throw error
  }

  const storage = getStorage()
  const now = new Date()
  const key = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${processed.extension}`
  const baseName = (file.name || "image").replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "image"
  const fileName = `${baseName}.${processed.extension}`

  await storage.put(key, processed.buffer, processed.mime)
  try {
    const asset = await getDb().transaction(async (tx) => {
      const [row] = await tx
        .insert(mediaAssets)
        .values({
          provider: storage.provider,
          storageKey: key,
          fileName,
          displayName: fields.displayName?.trim() || baseName,
          altText: fields.altText,
          mimeType: processed.mime,
          sizeBytes: processed.buffer.length,
          width: processed.width,
          height: processed.height,
          checksum: sha256(processed.buffer.toString("base64")),
          category: fields.category,
          uploadedById: admin.user.id,
        })
        .returning()
      await recordAudit(tx, {
        actor: admin.actor,
        action: "media.uploaded",
        entityType: "media",
        entityId: row.id,
        summary: `Uploaded ${fileName} (${processed.mime}, ${processed.width ?? "?"}×${processed.height ?? "?"})`,
        metadata: { category: fields.category, sizeBytes: processed.buffer.length },
      })
      return row
    })
    return toMediaSummary(asset)
  } catch (error) {
    await storage.delete(key).catch(() => {})
    throw error
  }
}

/**
 * Replaces an uploaded asset's file while keeping its id, so every page that
 * references it updates automatically. The version in the public URL changes,
 * which busts browser and CDN caches.
 */
export async function replaceMediaFile(admin: AdminContext, id: string, file: File): Promise<MediaSummary> {
  const db = getDb()
  const [existing] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id))
  if (!existing) throw new ActionError("not_found", "This media item no longer exists.")
  if (existing.provider === "static") {
    throw new ActionError("invalid", "Built-in site assets are part of the codebase. Upload a new image and select it instead.")
  }
  const maxBytes = getEnv().MEDIA_MAX_UPLOAD_MB * 1024 * 1024
  let processed
  try {
    processed = await processUpload(Buffer.from(await file.arrayBuffer()), file.type, maxBytes)
  } catch (error) {
    if (error instanceof MediaValidationError) throw new ActionError("invalid", error.message)
    throw error
  }
  const storage = getStorage()
  const now = new Date()
  const key = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${processed.extension}`
  await storage.put(key, processed.buffer, processed.mime)
  try {
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(mediaAssets)
        .set({
          storageKey: key,
          provider: storage.provider,
          fileName: existing.fileName.replace(/\.[^.]+$/, `.${processed.extension}`),
          mimeType: processed.mime,
          sizeBytes: processed.buffer.length,
          width: processed.width,
          height: processed.height,
          checksum: sha256(processed.buffer.toString("base64")),
          version: sql`${mediaAssets.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(mediaAssets.id, id))
        .returning()
      await recordAudit(tx, {
        actor: admin.actor,
        action: "media.replaced",
        entityType: "media",
        entityId: id,
        summary: `Replaced the file of ${existing.displayName} (now version ${row.version})`,
      })
      return row
    })
    await storage.delete(existing.storageKey).catch(() => {})
    await invalidateCacheTags([CACHE_TAGS.media])
    return toMediaSummary(updated)
  } catch (error) {
    await storage.delete(key).catch(() => {})
    throw error
  }
}

export async function updateMediaMetadata(
  admin: AdminContext,
  input: { id: string; displayName: string; altText: string; category: MediaCategory }
): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(mediaAssets).where(eq(mediaAssets.id, input.id))
    if (!existing) throw new ActionError("not_found", "This media item no longer exists.")
    await tx
      .update(mediaAssets)
      .set({ displayName: input.displayName, altText: input.altText, category: input.category, updatedAt: new Date() })
      .where(eq(mediaAssets.id, input.id))
    const fields = (["displayName", "altText", "category"] as const).filter((field) => existing[field] !== input[field])
    await recordAudit(tx, {
      actor: admin.actor,
      action: "media.updated",
      entityType: "media",
      entityId: input.id,
      summary: `Updated ${fields.join(", ") || "nothing"} on ${existing.displayName}`,
      metadata: { fields },
    })
  })
  await invalidateCacheTags([CACHE_TAGS.media])
}

/** Deletes an unreferenced upload. Referenced assets are protected here and by the database (RESTRICT). */
export async function deleteMedia(admin: AdminContext, id: string): Promise<void> {
  const db = getDb()
  const removed = await db.transaction(async (tx) => {
    const [asset] = await tx.select().from(mediaAssets).where(eq(mediaAssets.id, id)).for("update")
    if (!asset) throw new ActionError("not_found", "This media item no longer exists.")
    if (asset.provider === "static") throw new ActionError("invalid", "Built-in site assets cannot be deleted from the admin panel.")
    const [{ value }] = await tx.select({ value: count() }).from(mediaUsages).where(eq(mediaUsages.mediaId, id))
    if (value > 0) {
      throw new ActionError("conflict", `This image is used in ${value} place${value === 1 ? "" : "s"}. Replace it there first, then delete it.`)
    }
    await tx.delete(mediaAssets).where(eq(mediaAssets.id, id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "media.deleted",
      entityType: "media",
      entityId: id,
      summary: `Deleted ${asset.displayName} (${asset.fileName})`,
    })
    return asset
  })
  await getStorage().delete(removed.storageKey).catch((error) => console.error("[media] file cleanup failed", error))
  await invalidateCacheTags([CACHE_TAGS.media])
}

export interface MediaReference {
  /** Asset id, or a /public path used by verified defaults. */
  value: string
  field: string
  label: string
}

/**
 * Rebuilds the usage rows for one entity inside the caller's transaction.
 * Static default paths are mapped to their seeded library entries. Unknown
 * ids are rejected so content can never point at a missing asset.
 */
export async function syncMediaUsages(tx: Executor, entityType: string, entityId: string, references: MediaReference[]): Promise<void> {
  await tx.delete(mediaUsages).where(and(eq(mediaUsages.entityType, entityType), eq(mediaUsages.entityId, entityId)))
  if (references.length === 0) return

  const ids = references.filter((ref) => UUID_PATTERN.test(ref.value)).map((ref) => ref.value)
  const paths = references.filter((ref) => ref.value.startsWith("/")).map((ref) => ref.value)
  const known = await tx
    .select({ id: mediaAssets.id, storageKey: mediaAssets.storageKey })
    .from(mediaAssets)
    .where(or(ids.length ? inArray(mediaAssets.id, ids) : sql`false`, paths.length ? inArray(mediaAssets.storageKey, paths) : sql`false`))
  const byId = new Set(known.map((row) => row.id))
  const byPath = new Map(known.map((row) => [row.storageKey, row.id]))

  const rows = new Map<string, typeof mediaUsages.$inferInsert>()
  for (const ref of references) {
    const mediaId = UUID_PATTERN.test(ref.value) ? (byId.has(ref.value) ? ref.value : null) : byPath.get(ref.value) ?? null
    if (!mediaId) {
      if (UUID_PATTERN.test(ref.value)) throw new ActionError("invalid", `${ref.label}: the selected image no longer exists.`)
      continue
    }
    rows.set(`${mediaId}|${ref.field}`, { mediaId, entityType, entityId, field: ref.field.slice(0, 160), label: ref.label.slice(0, 200) })
  }
  if (rows.size > 0) await tx.insert(mediaUsages).values([...rows.values()]).onConflictDoNothing()
}
