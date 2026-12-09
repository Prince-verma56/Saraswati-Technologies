/**
 * Commercial information for catalogue products.
 *
 * Product identity (title, description, deployment, artwork) stays in the
 * verified catalogue dataset; only the commercial layer is editable, and it
 * lives here so PostgreSQL is the source of truth for every figure the public
 * site shows. One row per catalogue slug — products are never duplicated.
 *
 * Amounts are whole Indian rupees. `billing_period` is empty unless the source
 * listing states a duration, so a figure is never rendered as "/month" without
 * verification, and `tax_display_text` is stored verbatim rather than derived.
 */
import { boolean, date, index, integer, jsonb, pgTable, text, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import type { PriceVariant } from "@/lib/pricing/types"
import { EMPTY_SUBSCRIPTION, type SubscriptionConfig } from "@/lib/pricing/subscription"
import { createdAt, updatedAt } from "./columns"

export const productPricing = pgTable(
  "product_pricing",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Catalogue slug from data/catalogue/products-data.ts. */
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    /** fixed | from | quote | contact */
    pricingMode: varchar("pricing_mode", { length: 16 }).notNull().default("quote"),
    priceAmount: integer("price_amount"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    priceLabel: varchar("price_label", { length: 60 }).notNull().default(""),
    billingPeriod: varchar("billing_period", { length: 60 }).notNull().default(""),
    taxDisplayText: varchar("tax_display_text", { length: 160 }).notNull().default(""),
    /** GST percentage, or null where no rate is confirmed. */
    taxRatePercent: integer("tax_rate_percent"),
    /** True when the listed amount already contains the tax. */
    taxInclusive: boolean("tax_inclusive").notNull().default(true),
    /** Internal only — never served to the public site. */
    pricingNotes: text("pricing_notes").notNull().default(""),
    variants: jsonb("variants").$type<PriceVariant[]>().notNull().default([]),
    /**
     * Duration × authorized-user subscription configuration, for products sold
     * that way (SAP Learning Hub). `enabled: false` — the default for every
     * other product — means the ordinary purchase panel is used and nothing
     * here is read. The per-user monthly amount is deliberately nullable: a
     * product never shows a subscription total until an administrator has set
     * a figure.
     */
    subscription: jsonb("subscription").$type<SubscriptionConfig>().notNull().default(EMPTY_SUBSCRIPTION),
    /**
     * How this product is configured:
     *   legacy  — the fused `variants` list (what every product used to do)
     *   matrix  — the duration × users grid in `product_price_combinations`
     *   formula — the `subscription` block above
     *   flat    — one amount, nothing to choose
     * Defaults to `legacy`, so adding the grid changed no existing product.
     */
    configurationMode: varchar("configuration_mode", { length: 16 }).notNull().default("legacy"),
    showPrice: boolean("show_price").notNull().default(true),
    validUntil: date("valid_until", { mode: "string" }),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("product_pricing_slug_key").on(table.productSlug),
    index("product_pricing_mode_idx").on(table.pricingMode),
  ]
)
