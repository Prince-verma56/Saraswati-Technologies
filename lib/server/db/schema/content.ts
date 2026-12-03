/** Structured page content (drafts, published snapshots) and revisions. */
import { boolean, index, integer, jsonb, pgTable, text, timestamp, unique, uuid, varchar } from "drizzle-orm/pg-core"
import { pageStatus } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const cmsPages = pgTable("cms_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Matches a definition in lib/cms/definitions. */
  key: varchar("key", { length: 80 }).notNull().unique(),
  route: varchar("route", { length: 200 }).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  status: pageStatus("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  publishedById: uuid("published_by_id"),
  /** Last draft change to any section. Unpublished changes exist when > publishedAt. */
  draftUpdatedAt: timestamp("draft_updated_at", { withTimezone: true }).notNull().defaultNow(),
  draftUpdatedById: uuid("draft_updated_by_id"),
  createdAt: createdAt(),
})

export const cmsSections = pgTable(
  "cms_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => cmsPages.id, { onDelete: "cascade" }),
    key: varchar("key", { length: 80 }).notNull(),
    draftData: jsonb("draft_data").$type<Record<string, unknown>>().notNull(),
    draftVisible: boolean("draft_visible").notNull().default(true),
    draftPosition: integer("draft_position").notNull().default(0),
    publishedData: jsonb("published_data").$type<Record<string, unknown>>(),
    publishedVisible: boolean("published_visible").notNull().default(true),
    publishedPosition: integer("published_position").notNull().default(0),
    /** Optimistic-concurrency counter: a stale editor cannot overwrite newer work. */
    version: integer("version").notNull().default(1),
    updatedAt: updatedAt(),
    updatedById: uuid("updated_by_id"),
  },
  (table) => [unique("cms_sections_page_key").on(table.pageId, table.key)]
)

/** Immutable snapshots for pages, services, case studies and jobs. */
export const contentRevisions = pgTable(
  "content_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: varchar("entity_type", { length: 40 }).notNull(),
    entityId: varchar("entity_id", { length: 120 }).notNull(),
    revision: integer("revision").notNull(),
    kind: varchar("kind", { length: 20 }).notNull(),
    summary: text("summary").notNull().default(""),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    createdById: uuid("created_by_id"),
    createdByName: varchar("created_by_name", { length: 120 }),
  },
  (table) => [
    unique("content_revisions_entity_revision").on(table.entityType, table.entityId, table.revision),
    index("content_revisions_entity_idx").on(table.entityType, table.entityId),
  ]
)
