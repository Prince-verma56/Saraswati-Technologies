/**
 * PostgreSQL schema for the Saraswati Technologies administration system,
 * split by domain. Migrations are generated from these files with drizzle-kit
 * (`npm run db:generate`) into /drizzle and applied with `npm run db:migrate`.
 * Column names are explicit snake_case so the SQL stays reviewable.
 *
 * Content entities keep a working copy (draft) in their columns and a validated
 * `published_data` snapshot that the public website reads, so draft edits never
 * reach the public site until they are published.
 */
export * from "./enums"
export * from "./identity"
export * from "./security"
export * from "./media"
export * from "./content"
export * from "./editorial"
export * from "./enquiries"
export * from "./seo-settings"
export * from "./pricing"
export * from "./currency"
export * from "./commerce"
export * from "./coupons"
export * from "./configuration"
export * from "./customers"
export * from "./orders"
export * from "./messaging"
export * from "./analytics"
export * from "./downloads"
