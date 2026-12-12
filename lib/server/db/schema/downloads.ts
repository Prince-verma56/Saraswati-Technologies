/**
 * The software download centre: packages, their version history, installation
 * documents and the categories both are filed under.
 *
 * ## Why the bytes are not here, and never will be
 *
 * A software package is hundreds of megabytes. Nothing in this schema holds
 * one. A package row holds *metadata plus the identifier of a file on an
 * approved host*, so delivery is a redirect to that host and never a stream
 * through the application. Putting a 560 MB installer behind a Next.js route
 * would turn one download into minutes of occupied server, and putting it in
 * the deployment would make every deploy carry it.
 *
 * Installation documents are different in kind: a PDF guide is measured in
 * hundreds of kilobytes, so it may live in our own storage and be served with
 * the access check applied. Both sources are supported and a document says
 * which one it uses.
 *
 * ## Visibility is a column, not a convention
 *
 * Every resource carries `visibility`. The public readers filter on it, the
 * link resolver re-checks it, and a document that names a customer's own
 * connection details can be marked `customers` or `internal` so it is never
 * served to a stranger. A guide that was never reviewed cannot be published
 * publicly at all — see `security_reviewed_at`.
 *
 * Like the editorial entities, each row keeps a working copy in its columns
 * and a validated `published_data` snapshot that the public site reads, and
 * deletion is soft so the audit trail and revisions survive.
 */
import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core"
import { contentStatus, documentSource, downloadPlatform, resourceVisibility } from "./enums"
import { createdAt, updatedAt } from "./columns"
import { mediaAssets } from "./media"

const lifecycleColumns = () => ({
  publishedSlug: varchar("published_slug", { length: 120 }).unique(),
  publishedData: jsonb("published_data").$type<Record<string, unknown>>(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  /**
   * Scheduled publication. A published row whose `publish_from` is still in
   * the future is withheld from the public readers — so "publish on Monday"
   * is one save rather than a reminder in somebody's calendar.
   */
  publishFrom: timestamp("publish_from", { withTimezone: true }),
  createdById: uuid("created_by_id"),
  updatedById: uuid("updated_by_id"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  deletedById: uuid("deleted_by_id"),
})

/**
 * The shelves of the resource library.
 *
 * A table rather than an enum because the owner will add shelves — release
 * notes, troubleshooting, FAQs — long after this is written, and a new shelf
 * should not be a deployment. The public page only ever shows a category that
 * currently holds a published resource, so an empty shelf is invisible rather
 * than embarrassing.
 */
export const downloadCategories = pgTable(
  "download_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: varchar("key", { length: 60 }).notNull().unique(),
    label: varchar("label", { length: 80 }).notNull(),
    description: varchar("description", { length: 240 }).notNull().default(""),
    /** `software` shelves hold packages; `document` shelves hold guides. */
    kind: varchar("kind", { length: 16 }).notNull().default("software"),
    position: integer("position").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("download_categories_position_idx").on(table.position)]
)

export const softwarePackages = pgTable(
  "software_packages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    /** One or two lines on the card. */
    summary: varchar("summary", { length: 400 }).notNull().default(""),
    description: text("description").notNull().default(""),
    platform: downloadPlatform("platform").notNull(),
    categoryId: uuid("category_id").references(() => downloadCategories.id, { onDelete: "set null" }),

    /** Empty until the business states one. Never inferred from a filename. */
    version: varchar("version", { length: 60 }).notNull().default(""),
    /** ZIP, RAR, EXE, DMG … taken from the real file, upper-cased. */
    fileFormat: varchar("file_format", { length: 16 }).notNull().default(""),
    /** The exact name of the file on the host, shown in the confirmation dialog. */
    fileName: varchar("file_name", { length: 200 }).notNull().default(""),
    /** Bytes, as the host reports them. `bigint` because an ISO outgrows `integer`. */
    fileSizeBytes: bigint("file_size_bytes", { mode: "number" }).notNull().default(0),
    /** The software's own release date, if the business publishes one. */
    releaseDate: date("release_date", { mode: "string" }),
    /** When the file itself last changed on the host. Verified metadata, not a guess. */
    fileUpdatedAt: timestamp("file_updated_at", { withTimezone: true }),

    systemRequirements: jsonb("system_requirements").$type<string[]>().notNull().default([]),
    releaseNotes: text("release_notes").notNull().default(""),
    installationNotes: text("installation_notes").notNull().default(""),

    /**
     * The individual file on the approved host — an identifier, not a URL.
     *
     * Storing the id rather than a pasted link means every URL the site emits
     * is built by one function from one allow-listed host, so no amount of
     * careless pasting in the admin panel can send a visitor somewhere else.
     */
    driveFileId: varchar("drive_file_id", { length: 100 }).notNull().default(""),
    /** The shared folder, offered when an individual file becomes unavailable. */
    driveFolderId: varchar("drive_folder_id", { length: 100 }).notNull().default(""),

    iconImageId: uuid("icon_image_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    visibility: resourceVisibility("visibility").notNull().default("public"),
    /** Flashed on the card. Set by the service when a newer version supersedes. */
    isLatest: boolean("is_latest").notNull().default(true),

    status: contentStatus("status").notNull().default("draft"),
    position: integer("position").notNull().default(0),
    ...lifecycleColumns(),
  },
  (table) => [
    index("software_packages_status_position_idx").on(table.status, table.position),
    index("software_packages_platform_idx").on(table.platform),
    uniqueIndex("software_packages_slug_active_key").on(table.slug).where(sql`${table.deletedAt} IS NULL`),
  ]
)

/**
 * Every version of a package that was ever published, oldest first.
 *
 * Written when a package is published with a version, file or size that
 * differs from the one before it. The previous row is stamped `superseded_at`
 * rather than updated, so "which build did we ship in March?" has an answer
 * that nobody has to reconstruct.
 */
export const softwareReleases = pgTable(
  "software_releases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => softwarePackages.id, { onDelete: "cascade" }),
    version: varchar("version", { length: 60 }).notNull().default(""),
    fileFormat: varchar("file_format", { length: 16 }).notNull().default(""),
    fileName: varchar("file_name", { length: 200 }).notNull().default(""),
    fileSizeBytes: bigint("file_size_bytes", { mode: "number" }).notNull().default(0),
    driveFileId: varchar("drive_file_id", { length: 100 }).notNull().default(""),
    releaseDate: date("release_date", { mode: "string" }),
    releaseNotes: text("release_notes").notNull().default(""),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    publishedById: uuid("published_by_id"),
    /** Null for the release currently on offer. */
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
  },
  (table) => [
    index("software_releases_package_idx").on(table.packageId, table.publishedAt),
    index("software_releases_current_idx").on(table.packageId).where(sql`${table.supersededAt} IS NULL`),
  ]
)

export const installationDocuments = pgTable(
  "installation_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description").notNull().default(""),
    categoryId: uuid("category_id").references(() => downloadCategories.id, { onDelete: "set null" }),
    /** The operating systems this guide covers. Empty means "any". */
    platforms: jsonb("platforms").$type<string[]>().notNull().default([]),

    source: documentSource("source").notNull().default("drive"),
    /** Set when `source = 'drive'`. An identifier on the approved host. */
    driveFileId: varchar("drive_file_id", { length: 100 }).notNull().default(""),
    /** Set when `source = 'upload'`. Object key in media storage. */
    storageKey: varchar("storage_key", { length: 500 }).notNull().default(""),
    fileName: varchar("file_name", { length: 200 }).notNull().default(""),
    fileSizeBytes: bigint("file_size_bytes", { mode: "number" }).notNull().default(0),
    checksum: varchar("checksum", { length: 64 }),
    /** Bumped when the file is replaced; part of the delivery URL. */
    fileVersion: integer("file_version").notNull().default(1),

    /** Only ever set from the real file. Null means "not counted". */
    pageCount: integer("page_count"),
    /** The date printed on the document, if it carries one. */
    documentUpdatedAt: date("document_updated_at", { mode: "string" }),

    visibility: resourceVisibility("visibility").notNull().default("customers"),
    /**
     * When a named administrator confirmed they had read the whole document
     * and it contains no password, token, customer-specific connection detail
     * or other person's information.
     *
     * Publishing a document at `public` visibility without this is refused.
     * A guide to logging in to a remote desktop is exactly the kind of file
     * that quietly carries one customer's host name and credentials, and the
     * cost of publishing that is not recoverable by unpublishing it later.
     */
    securityReviewedAt: timestamp("security_reviewed_at", { withTimezone: true }),
    securityReviewedById: uuid("security_reviewed_by_id"),
    securityReviewNote: varchar("security_review_note", { length: 300 }).notNull().default(""),

    status: contentStatus("status").notNull().default("draft"),
    position: integer("position").notNull().default(0),
    ...lifecycleColumns(),
  },
  (table) => [
    index("installation_documents_status_position_idx").on(table.status, table.position),
    uniqueIndex("installation_documents_slug_active_key").on(table.slug).where(sql`${table.deletedAt} IS NULL`),
  ]
)

/** Which guides belong with which packages. Rebuilt on every document save. */
export const documentPackageLinks = pgTable(
  "document_package_links",
  {
    documentId: uuid("document_id")
      .notNull()
      .references(() => installationDocuments.id, { onDelete: "cascade" }),
    packageId: uuid("package_id")
      .notNull()
      .references(() => softwarePackages.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.documentId, table.packageId] }),
    index("document_package_links_package_idx").on(table.packageId),
  ]
)
