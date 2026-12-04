/**
 * Multi-currency: the currencies the site may display, the published rate for
 * each, and the history of how those rates changed.
 *
 * Two conventions are fixed here and must not be mixed with their inverses:
 *
 *  - **Rate direction.** `currency_rates.rate` is how many units of the TARGET
 *    currency one unit of the BASE buys. 1 INR = 0.0107553 USD. It is never
 *    "rupees per dollar".
 *  - **Amounts.** Money is held in minor units (paise, cents, pence) as
 *    integers. `minor_unit_digits` says how many minor units make one major
 *    unit; `decimal_digits` is a separate, display-only setting.
 *
 * Product prices stay in their own tables in canonical INR and are never
 * overwritten with a converted value.
 */
import { sql } from "drizzle-orm"
import { bigserial, boolean, check, index, integer, numeric, pgTable, smallint, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { createdAt, updatedAt } from "./columns"

export const currencies = pgTable(
  "currencies",
  {
    /** ISO 4217. The identity of a currency is its code, never its symbol. */
    code: varchar("code", { length: 3 }).primaryKey(),
    name: varchar("name", { length: 60 }).notNull(),
    symbol: varchar("symbol", { length: 8 }).notNull(),
    /** BCP 47 tag used for formatting, e.g. `en-IN`. */
    locale: varchar("locale", { length: 20 }).notNull(),
    /** Decimals shown to a reader. Display only — not how the amount is held. */
    decimalDigits: smallint("decimal_digits").notNull().default(2),
    /** Minor units per major unit: 2 for paise/cents/pence, 0 for yen. */
    minorUnitDigits: smallint("minor_unit_digits").notNull().default(2),
    isEnabled: boolean("is_enabled").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("currencies_enabled_order_idx").on(table.isEnabled, table.displayOrder),
    check("currencies_code_is_iso", sql`${table.code} ~ '^[A-Z]{3}$'`),
    check("currencies_decimal_digits_range", sql`${table.decimalDigits} BETWEEN 0 AND 4`),
    check("currencies_minor_unit_digits_range", sql`${table.minorUnitDigits} BETWEEN 0 AND 4`),
  ]
)

export const currencyRates = pgTable(
  "currency_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    baseCode: varchar("base_code", { length: 3 })
      .notNull()
      .references(() => currencies.code, { onDelete: "restrict" }),
    targetCode: varchar("target_code", { length: 3 })
      .notNull()
      .references(() => currencies.code, { onDelete: "restrict" }),
    /** Units of TARGET for one unit of BASE. Ten decimals carries small rates. */
    rate: numeric("rate", { precision: 20, scale: 10 }).notNull(),
    /** When this rate is considered to have taken effect — the rate's own date. */
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull().defaultNow(),
    /** `published` reaches the public site; `draft` does not. */
    status: varchar("status", { length: 16 }).notNull().default("draft"),
    /**
     * Where the number came from. `external_unverified` marks a figure taken
     * from an outside reference and not yet signed off by the business, so the
     * admin can show it as pending rather than as an approved rate.
     */
    provenance: varchar("provenance", { length: 24 }).notNull().default("owner"),
    notes: text("notes").notNull().default(""),
    updatedById: uuid("updated_by_id"),
    publishedById: uuid("published_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("currency_rates_pair_key").on(table.baseCode, table.targetCode),
    index("currency_rates_status_idx").on(table.status),
    check("currency_rates_positive", sql`${table.rate} > 0`),
    check("currency_rates_not_self", sql`${table.baseCode} <> ${table.targetCode}`),
  ]
)

/** Append-only: every rate change, with both sides of it. */
export const currencyRateHistory = pgTable(
  "currency_rate_history",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    targetCode: varchar("target_code", { length: 3 }).notNull(),
    baseCode: varchar("base_code", { length: 3 }).notNull(),
    previousRate: numeric("previous_rate", { precision: 20, scale: 10 }),
    newRate: numeric("new_rate", { precision: 20, scale: 10 }).notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    provenance: varchar("provenance", { length: 24 }).notNull().default("owner"),
    notes: text("notes").notNull().default(""),
    changedById: uuid("changed_by_id"),
    changedByEmail: varchar("changed_by_email", { length: 254 }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("currency_rate_history_target_idx").on(table.targetCode, table.changedAt)]
)

/**
 * One row, enforced by a primary key that can only hold `true`. The base
 * currency is deliberately not casually editable: changing it would reinterpret
 * every stored price.
 */
export const currencySettings = pgTable("currency_settings", {
  id: boolean("id").primaryKey().default(true),
  baseCode: varchar("base_code", { length: 3 }).notNull().default("INR"),
  defaultDisplayCode: varchar("default_display_code", { length: 3 }).notNull().default("INR"),
  /** How long a rate stays "recent". Manual rates need a generous window. */
  rateValidityHours: integer("rate_validity_hours").notNull().default(720),
  /** `show_with_notice` keeps a stale rate visible and says so; `hide` drops it. */
  staleRatePolicy: varchar("stale_rate_policy", { length: 24 }).notNull().default("show_with_notice"),
  updatedById: uuid("updated_by_id"),
  updatedAt: updatedAt(),
}, (table) => [check("currency_settings_single_row", sql`${table.id} = true`)])
