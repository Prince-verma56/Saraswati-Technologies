/**
 * Catalogue products and their galleries.
 *
 * Until now product identity lived only in `data/catalogue/products-data.ts`, a
 * verified dataset where every record carries `sourceAppearance` — the place on
 * the company's own site where the product was observed. That provenance is the
 * reason the catalogue was never editable, and it is preserved here in the
 * `provenance` column: the seed promotes those 53 records into rows rather than
 * inventing a new catalogue beside them.
 *
 * The commercial layer stays where it already is. `product_pricing` keys on
 * `product_slug`, and `products.slug` is the other side of that join, which is
 * why a slug may not be renamed once an order references it.
 *
 * Images follow the same convention as page content: a value is either a media
 * library UUID or a verified `/public` path, so `resolveImages()` handles both
 * without a second code path.
 */
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { contentStatus, fulfilmentStatus, productBadge, productType } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Public URL segment and the join key to `product_pricing.product_slug`. */
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    /**
     * Null until the business assigns one. No SKU is generated: an invented
     * identifier would look authoritative while meaning nothing.
     */
    sku: varchar("sku", { length: 64 }).unique(),
    title: varchar("title", { length: 200 }).notNull(),
    subtitle: varchar("subtitle", { length: 240 }).notNull().default(""),
    shortDescription: text("short_description").notNull().default(""),
    fullDescription: text("full_description").notNull().default(""),
    category: varchar("category", { length: 80 }).notNull(),
    deployment: varchar("deployment", { length: 40 }).notNull(),
    productType: productType("product_type").notNull().default("service"),
    brand: varchar("brand", { length: 80 }).notNull().default(""),
    status: contentStatus("status").notNull().default("draft"),

    // Fulfilment
    fulfilmentStatus: fulfilmentStatus("fulfilment_status").notNull().default("request_pricing"),
    /** Only where the business states one; never estimated on its behalf. */
    deliveryEstimate: varchar("delivery_estimate", { length: 120 }).notNull().default(""),

    // Open-ended product detail
    features: jsonb("features").$type<string[]>().notNull().default([]),
    specifications: jsonb("specifications").$type<Record<string, string>>().notNull().default({}),
    requirements: jsonb("requirements").$type<string[]>().notNull().default([]),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    licenceType: varchar("licence_type", { length: 80 }).notNull().default(""),
    accessDuration: varchar("access_duration", { length: 80 }).notNull().default(""),

    /** Media library UUID or a verified `/public` path. */
    primaryImage: varchar("primary_image", { length: 500 }).notNull().default(""),

    /**
     * A test article, not something the business sells.
     *
     * Explicit rather than inferred from a zero price, because the two are
     * different claims: a real product could be free in a promotion, and a
     * demo product could be mispriced. This flag is what keeps it out of the
     * public catalogue and behind the testing allowlist.
     */
    isDemo: boolean("is_demo").notNull().default(false),

    // Where the product appears on the public site
    featured: boolean("featured").notNull().default(false),
    showOnHomepage: boolean("show_on_homepage").notNull().default(false),
    showInCatalogue: boolean("show_in_catalogue").notNull().default(true),
    badge: productBadge("badge").notNull().default("none"),
    displayOrder: integer("display_order").notNull().default(0),
    relatedSlugs: jsonb("related_slugs").$type<string[]>().notNull().default([]),

    // SEO. The absolute URL is built by the SEO service; only the path is stored.
    seoTitle: varchar("seo_title", { length: 200 }).notNull().default(""),
    seoDescription: varchar("seo_description", { length: 320 }).notNull().default(""),
    seoImage: varchar("seo_image", { length: 500 }).notNull().default(""),
    seoNoIndex: boolean("seo_no_index").notNull().default(false),
    canonicalPath: varchar("canonical_path", { length: 300 }).notNull().default(""),

    /** `sourceAppearance` from the verified catalogue: where this was observed. */
    provenance: varchar("provenance", { length: 200 }).notNull().default(""),

    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Soft delete. A product with order history is archived, never removed. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdById: uuid("created_by_id"),
    updatedById: uuid("updated_by_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("products_status_order_idx").on(table.status, table.displayOrder),
    index("products_category_idx").on(table.category),
    index("products_featured_idx").on(table.featured),
    index("products_archived_idx").on(table.archivedAt),
    index("products_updated_idx").on(table.updatedAt),
  ]
)

/**
 * Ordered gallery. The primary image stays on `products.primary_image` so the
 * card and the listing never have to join to render a thumbnail.
 */
export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Media library UUID or a verified `/public` path. */
    mediaRef: varchar("media_ref", { length: 500 }).notNull(),
    altText: text("alt_text").notNull().default(""),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("product_images_position_key").on(table.productId, table.position),
    index("product_images_product_idx").on(table.productId),
  ]
)
