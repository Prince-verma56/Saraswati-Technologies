/**
 * Transactional e-mail: the templates an administrator edits, and the log of
 * what was actually sent.
 *
 * `dedupeKey` is the important column. Payment providers retry webhooks, and a
 * retry must not mean a second "payment received" e-mail. Every send names the
 * thing it is about — order id plus template key — and the unique index makes a
 * duplicate physically impossible rather than merely unlikely.
 */
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { emailStatus } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stable identifier the code sends by, e.g. "payment_successful". */
    key: varchar("key", { length: 48 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: varchar("description", { length: 240 }).notNull().default(""),
    subject: varchar("subject", { length: 200 }).notNull(),
    /** Short line some clients show beside the subject. */
    preheader: varchar("preheader", { length: 200 }).notNull().default(""),
    heading: varchar("heading", { length: 200 }).notNull().default(""),
    /**
     * Body with {{placeholders}}. Rendered by substitution into an escaped
     * HTML layout — never evaluated, so a template can never execute anything.
     */
    body: text("body").notNull().default(""),
    ctaLabel: varchar("cta_label", { length: 60 }).notNull().default(""),
    ctaPath: varchar("cta_path", { length: 200 }).notNull().default(""),
    /** Off suppresses this notification without deleting its wording. */
    enabled: boolean("enabled").notNull().default(true),
    /** True for messages to the team rather than the customer. */
    internal: boolean("internal").notNull().default(false),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("email_templates_key_key").on(table.key)]
)

export const emailLog = pgTable(
  "email_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    templateKey: varchar("template_key", { length: 48 }).notNull(),
    toEmail: varchar("to_email", { length: 254 }).notNull(),
    subject: varchar("subject", { length: 200 }).notNull(),
    status: emailStatus("status").notNull().default("queued"),
    /**
     * One send per thing-worth-sending. Unique, so a retried webhook or a
     * double submit cannot produce a second message.
     */
    dedupeKey: varchar("dedupe_key", { length: 160 }).notNull(),
    orderId: uuid("order_id"),
    providerMessageId: varchar("provider_message_id", { length: 200 }).notNull().default(""),
    attempts: integer("attempts").notNull().default(0),
    /** Never contains the message body, which may carry personal detail. */
    error: text("error").notNull().default(""),
    /** Which variables were substituted, for support. No secrets. */
    context: jsonb("context").$type<Record<string, unknown>>().notNull().default({}),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("email_log_dedupe_key").on(table.dedupeKey),
    index("email_log_status_idx").on(table.status, table.createdAt),
    index("email_log_order_idx").on(table.orderId),
  ]
)

/**
 * Which products the homepage shows, and in what order.
 *
 * The featured showcase and the platforms grid used to read hardcoded slug
 * arrays in the components. They read this instead, so the owner can change the
 * shop window without a deployment. A slot pointing at a product that is no
 * longer published is skipped when the page is built.
 */
export const homepageProductSlots = pgTable(
  "homepage_product_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** featured | major_platforms */
    section: varchar("section", { length: 32 }).notNull(),
    position: integer("position").notNull(),
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    /** The short line under the name on the featured cards. */
    headline: varchar("headline", { length: 160 }).notNull().default(""),
    /** The one card that wears the solid blue treatment. */
    highlighted: boolean("highlighted").notNull().default(false),
    visible: boolean("visible").notNull().default(true),
    /** Optional artwork override: a media id or a verified /public path. */
    imageRef: varchar("image_ref", { length: 500 }).notNull().default(""),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("homepage_slots_section_position_key").on(table.section, table.position),
    index("homepage_slots_section_idx").on(table.section, table.position),
  ]
)
