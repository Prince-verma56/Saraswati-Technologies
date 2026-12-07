/** Contact-form enquiries, internal notes and status history. */
import { index, integer, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core"
import { enquiryStatus } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const enquiries = pgTable(
  "enquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human reference (ENQ-000042) derived from this identity column. */
    serial: integer("serial").generatedAlwaysAsIdentity().notNull().unique(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    company: varchar("company", { length: 160 }).notNull().default(""),
    /**
     * Where the enquirer is. Required by the requisition form, and empty on
     * records submitted before it asked — the columns default to '' rather
     * than being NOT NULL-with-backfill so no historical enquiry is rewritten
     * with a country it never stated.
     */
    country: varchar("country", { length: 80 }).notNull().default(""),
    /** ISO 3166-1 alpha-2. */
    countryCode: varchar("country_code", { length: 2 }).notNull().default(""),
    state: varchar("state", { length: 120 }).notNull().default(""),
    /** ISO 3166-2 subdivision part, empty where the country has no list. */
    stateCode: varchar("state_code", { length: 6 }).notNull().default(""),
    interest: varchar("interest", { length: 200 }).notNull().default(""),
    message: text("message").notNull(),
    sourcePage: varchar("source_page", { length: 200 }).notNull().default(""),
    sourceForm: varchar("source_form", { length: 60 }).notNull().default("contact"),
    status: enquiryStatus("status").notNull().default("new"),
    // Data minimisation: no IP address or user agent is stored with an enquiry.
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [index("enquiries_status_created_idx").on(table.status, table.createdAt), index("enquiries_created_idx").on(table.createdAt)]
)

export const enquiryNotes = pgTable(
  "enquiry_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    enquiryId: uuid("enquiry_id")
      .notNull()
      .references(() => enquiries.id, { onDelete: "cascade" }),
    authorId: uuid("author_id"),
    authorName: varchar("author_name", { length: 120 }).notNull(),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("enquiry_notes_enquiry_idx").on(table.enquiryId)]
)

export const enquiryStatusEvents = pgTable(
  "enquiry_status_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    enquiryId: uuid("enquiry_id")
      .notNull()
      .references(() => enquiries.id, { onDelete: "cascade" }),
    fromStatus: enquiryStatus("from_status"),
    toStatus: enquiryStatus("to_status").notNull(),
    changedById: uuid("changed_by_id"),
    changedByName: varchar("changed_by_name", { length: 120 }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("enquiry_status_events_enquiry_idx").on(table.enquiryId)]
)
