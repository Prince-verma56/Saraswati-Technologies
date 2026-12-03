import { defineConfig } from "drizzle-kit"

/**
 * drizzle-kit configuration. `npm run db:generate` diffs lib/server/db/schema/*
 * against /drizzle and writes a new SQL migration; `npm run db:migrate` applies
 * pending migrations through scripts/db/migrate.ts.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/server/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://localhost:5432/saraswati",
  },
  strict: true,
  verbose: true,
})
