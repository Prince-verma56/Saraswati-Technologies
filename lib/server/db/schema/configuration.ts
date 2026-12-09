/**
 * Product configuration: access duration and user count, as two independent axes.
 *
 * Until now a product's options were a flat list of fused labels — "1 Month ·
 * 1 User", "1 Month · 50 Users" — so the two axes could not be chosen
 * separately and every combination had to be written out by hand.
 *
 * The decisive fact is that the business's own prices are NOT linear. SAP
 * S/4HANA is ₹5,900 for one month and ₹9,440 for two, not ₹11,800; fifty users
 * for a month is ₹1,77,000, not fifty times the single-user price. So a
 * combination's price is stored explicitly in `product_price_combinations` and
 * is never derived by multiplying anything. A combination with no row simply
 * cannot be bought — the configurator marks it unavailable rather than
 * inventing a figure.
 *
 * Keyed by `product_slug`, like `product_pricing`, so the commercial layer
 * continues to join on one key.
 */
import { boolean, index, integer, pgTable, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { createdAt, updatedAt } from "./columns"

export const productDurations = pgTable(
  "product_durations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    /** Whole months. The sort key and the value carried onto an order. */
    months: integer("months").notNull(),
    /** Shown to the customer, e.g. "3 Months". */
    label: varchar("label", { length: 60 }).notNull(),
    position: integer("position").notNull().default(0),
    /** Off hides the option without losing it or its prices. */
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("product_durations_slug_months_key").on(table.productSlug, table.months),
    index("product_durations_slug_idx").on(table.productSlug, table.position),
  ]
)

export const productUserTiers = pgTable(
  "product_user_tiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    /** Named users this tier covers. */
    users: integer("users").notNull(),
    /** Shown to the customer, e.g. "50 Users". */
    label: varchar("label", { length: 60 }).notNull(),
    position: integer("position").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("product_user_tiers_slug_users_key").on(table.productSlug, table.users),
    index("product_user_tiers_slug_idx").on(table.productSlug, table.position),
  ]
)

/**
 * One priced cell of the duration × users grid. Whole rupees, like every other
 * published figure. No row means the combination is not sold.
 */
export const productPriceCombinations = pgTable(
  "product_price_combinations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    durationId: uuid("duration_id")
      .notNull()
      .references(() => productDurations.id, { onDelete: "cascade" }),
    userTierId: uuid("user_tier_id")
      .notNull()
      .references(() => productUserTiers.id, { onDelete: "cascade" }),
    /** Whole rupees. Explicit — never computed from another cell. */
    amount: integer("amount").notNull(),
    /** Qualifier shown under the price, e.g. "Dedicated server". */
    note: varchar("note", { length: 80 }).notNull().default(""),
    active: boolean("active").notNull().default(true),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("product_price_combinations_cell_key").on(table.durationId, table.userTierId),
    index("product_price_combinations_slug_idx").on(table.productSlug),
  ]
)
