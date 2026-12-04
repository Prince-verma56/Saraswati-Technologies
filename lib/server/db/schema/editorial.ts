/**
 * Services, case studies and job listings. Each row holds the working copy
 * (draft) in its columns plus a validated `published_data` snapshot that the
 * public site reads. Deletion is soft (`deleted_at`): the row, its revisions and
 * audit trail are kept, the public snapshot is withdrawn, and the slug becomes
 * reusable because uniqueness only applies to rows that are not deleted.
 */
import { sql } from "drizzle-orm"
import { boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { contentStatus, jobStatus } from "./enums"
import { createdAt, updatedAt } from "./columns"
import { mediaAssets } from "./media"

const lifecycleColumns = () => ({
  /** Slug under which the published snapshot is served (null when unpublished). */
  publishedSlug: varchar("published_slug", { length: 120 }).unique(),
  publishedData: jsonb("published_data").$type<Record<string, unknown>>(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdById: uuid("created_by_id"),
  updatedById: uuid("updated_by_id"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  deletedById: uuid("deleted_by_id"),
})

const editorialColumns = () => ({
  status: contentStatus("status").notNull().default("draft"),
  position: integer("position").notNull().default(0),
  ...lifecycleColumns(),
})

export interface ScopeItem {
  title: string
  description: string
}

export interface GalleryItem {
  mediaId: string
  caption: string
}

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    category: varchar("category", { length: 80 }).notNull(),
    shortDescription: text("short_description").notNull(),
    fullDescription: text("full_description").notNull().default(""),
    coverImageId: uuid("cover_image_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    gallery: jsonb("gallery").$type<GalleryItem[]>().notNull().default([]),
    keyFeatures: jsonb("key_features").$type<string[]>().notNull().default([]),
    technicalScope: jsonb("technical_scope").$type<ScopeItem[]>().notNull().default([]),
    /** Presentation variant used by the handcrafted /services page. */
    layout: varchar("layout", { length: 20 }).notNull().default("split"),
    /**
     * Commercial information. Services default to "quote": the company
     * publishes no fixed service fee, so a figure appears only once the
     * business verifies one and an administrator switches the mode.
     */
    pricingMode: varchar("pricing_mode", { length: 16 }).notNull().default("quote"),
    priceAmount: integer("price_amount"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    priceLabel: varchar("price_label", { length: 60 }).notNull().default(""),
    billingPeriod: varchar("billing_period", { length: 60 }).notNull().default(""),
    taxDisplayText: varchar("tax_display_text", { length: 160 }).notNull().default(""),
    taxRatePercent: integer("tax_rate_percent"),
    taxInclusive: boolean("tax_inclusive").notNull().default(true),
    pricingDescription: varchar("pricing_description", { length: 240 }).notNull().default(""),
    showPrice: boolean("show_price").notNull().default(false),
    ...editorialColumns(),
  },
  (table) => [
    index("services_status_position_idx").on(table.status, table.position),
    uniqueIndex("services_slug_active_key").on(table.slug).where(sql`${table.deletedAt} IS NULL`),
  ]
)

export const caseStudies = pgTable(
  "case_studies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    clientName: varchar("client_name", { length: 160 }).notNull().default(""),
    /** The client's name is only shown publicly when display permission is recorded. */
    clientDisplayApproved: boolean("client_display_approved").notNull().default(false),
    industry: varchar("industry", { length: 120 }).notNull().default(""),
    brief: text("brief").notNull().default(""),
    challenge: text("challenge").notNull().default(""),
    scopeOfWork: text("scope_of_work").notNull().default(""),
    solution: text("solution").notNull().default(""),
    outcome: text("outcome").notNull().default(""),
    coverImageId: uuid("cover_image_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    gallery: jsonb("gallery").$type<GalleryItem[]>().notNull().default([]),
    supportingLinks: jsonb("supporting_links").$type<{ label: string; url: string }[]>().notNull().default([]),
    ...editorialColumns(),
  },
  (table) => [
    index("case_studies_status_position_idx").on(table.status, table.position),
    uniqueIndex("case_studies_slug_active_key").on(table.slug).where(sql`${table.deletedAt} IS NULL`),
  ]
)

export const jobListings = pgTable(
  "job_listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    department: varchar("department", { length: 120 }).notNull().default(""),
    location: varchar("location", { length: 160 }).notNull().default(""),
    employmentType: varchar("employment_type", { length: 40 }).notNull().default("full_time"),
    experience: varchar("experience", { length: 160 }).notNull().default(""),
    description: text("description").notNull().default(""),
    responsibilities: jsonb("responsibilities").$type<string[]>().notNull().default([]),
    requiredSkills: jsonb("required_skills").$type<string[]>().notNull().default([]),
    applicationInstructions: text("application_instructions").notNull().default(""),
    deadline: date("deadline", { mode: "string" }),
    status: jobStatus("status").notNull().default("draft"),
    position: integer("position").notNull().default(0),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...lifecycleColumns(),
  },
  (table) => [
    index("job_listings_status_idx").on(table.status),
    uniqueIndex("job_listings_slug_active_key").on(table.slug).where(sql`${table.deletedAt} IS NULL`),
  ]
)
