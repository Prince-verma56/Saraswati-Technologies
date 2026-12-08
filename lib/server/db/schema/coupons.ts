/**
 * Discount coupons.
 *
 * Validation is server-side only. A code the browser sends is looked up here,
 * checked against its window, its eligibility rules and its usage limit, and
 * only then does the server apply a discount — the browser never decides what
 * a coupon is worth, and a withdrawn or expired code simply stops validating.
 *
 * Amounts are whole Indian rupees for `fixed`, whole percent for `percent`,
 * matching the rest of the pricing domain. Eligibility lists are empty when the
 * coupon applies to everything; an empty list is deliberately "no restriction"
 * rather than "nothing", because that is how an administrator reads a blank
 * field.
 */
import { boolean, date, index, integer, jsonb, pgTable, text, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { createdAt, updatedAt } from "./columns"

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stored upper-case; matched case-insensitively against what is typed. */
    code: varchar("code", { length: 40 }).notNull(),
    /** Shown to the customer under the applied chip. Never internal wording. */
    description: varchar("description", { length: 160 }).notNull().default(""),
    /** percent | fixed */
    discountType: varchar("discount_type", { length: 10 }).notNull().default("percent"),
    /** Whole percent (1–100) or whole rupees. */
    discountValue: integer("discount_value").notNull(),

    /** Inclusive window. Null on either side means "no bound". */
    startsOn: date("starts_on", { mode: "string" }),
    expiresOn: date("expires_on", { mode: "string" }),

    /** Catalogue slugs this applies to. Empty = every product. */
    productSlugs: jsonb("product_slugs").$type<string[]>().notNull().default([]),
    /** Subscription lengths this applies to, in months. Empty = every length. */
    durationMonths: jsonb("duration_months").$type<number[]>().notNull().default([]),
    /** Minimum undiscounted subtotal in rupees, or null for none. */
    minSubtotal: integer("min_subtotal"),

    /** Total redemptions allowed across all customers, or null for unlimited. */
    maxRedemptions: integer("max_redemptions"),
    redeemedCount: integer("redeemed_count").notNull().default(0),

    /** On: may be combined with the duration discount. Off: never stacked. */
    stackable: boolean("stackable").notNull().default(false),
    active: boolean("active").notNull().default(true),

    /** Internal only — never served to the public site. */
    notes: text("notes").notNull().default(""),

    createdById: uuid("created_by_id"),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("coupons_code_key").on(table.code),
    index("coupons_active_idx").on(table.active),
    index("coupons_expires_idx").on(table.expiresOn),
  ]
)
