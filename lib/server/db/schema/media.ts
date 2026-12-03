/** Media library assets and their usage references. */
import { index, integer, pgTable, primaryKey, text, uuid, varchar } from "drizzle-orm/pg-core"
import { mediaProvider, mediaCategory } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** static = an existing file in /public (read-only); local/s3 = uploaded. */
    provider: mediaProvider("provider").notNull(),
    /** Public path for static assets; object key for uploads. */
    storageKey: varchar("storage_key", { length: 500 }).notNull().unique(),
    fileName: varchar("file_name", { length: 200 }).notNull(),
    displayName: varchar("display_name", { length: 200 }).notNull(),
    altText: text("alt_text").notNull().default(""),
    mimeType: varchar("mime_type", { length: 80 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    checksum: varchar("checksum", { length: 64 }),
    category: mediaCategory("category").notNull().default("general"),
    /** Bumped when the file is replaced; part of the public URL for cache busting. */
    version: integer("version").notNull().default(1),
    uploadedById: uuid("uploaded_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("media_assets_category_idx").on(table.category)]
)

/**
 * Where each asset is referenced. Rebuilt in the same transaction as every content
 * save. The RESTRICT foreign key stops a referenced asset being deleted even if
 * application checks were bypassed.
 */
export const mediaUsages = pgTable(
  "media_usages",
  {
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    entityType: varchar("entity_type", { length: 40 }).notNull(),
    entityId: varchar("entity_id", { length: 120 }).notNull(),
    field: varchar("field", { length: 160 }).notNull(),
    label: varchar("label", { length: 200 }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.mediaId, table.entityType, table.entityId, table.field] }),
    index("media_usages_entity_idx").on(table.entityType, table.entityId),
  ]
)
