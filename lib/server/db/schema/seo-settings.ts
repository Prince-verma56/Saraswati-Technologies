/** Per-page/per-entity SEO records and validated site settings documents. */
import { boolean, integer, jsonb, pgTable, unique, uuid, varchar } from "drizzle-orm/pg-core"
import { updatedAt } from "./columns"
import { mediaAssets } from "./media"

export const seoRecords = pgTable(
  "seo_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** page | service | case_study | job */
    targetType: varchar("target_type", { length: 20 }).notNull(),
    /** Page key, or the entity id for services, case studies and jobs. */
    targetKey: varchar("target_key", { length: 120 }).notNull(),
    metaTitle: varchar("meta_title", { length: 200 }).notNull().default(""),
    metaDescription: varchar("meta_description", { length: 400 }).notNull().default(""),
    canonicalUrl: varchar("canonical_url", { length: 500 }).notNull().default(""),
    ogTitle: varchar("og_title", { length: 200 }).notNull().default(""),
    ogDescription: varchar("og_description", { length: 400 }).notNull().default(""),
    ogImageId: uuid("og_image_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    robotsIndex: boolean("robots_index").notNull().default(true),
    robotsFollow: boolean("robots_follow").notNull().default(true),
    structuredData: jsonb("structured_data").$type<Record<string, unknown>>(),
    updatedAt: updatedAt(),
    updatedById: uuid("updated_by_id"),
  },
  (table) => [unique("seo_records_target").on(table.targetType, table.targetKey)]
)

/** Validated JSON documents keyed by purpose (company, system). */
export const siteSettings = pgTable("site_settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  version: integer("version").notNull().default(1),
  updatedAt: updatedAt(),
  updatedById: uuid("updated_by_id"),
})
