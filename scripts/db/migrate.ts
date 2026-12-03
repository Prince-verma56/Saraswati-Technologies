/**
 * Applies pending SQL migrations from /drizzle (`npm run db:migrate`).
 * Uses DATABASE_URL, or TEST_DATABASE_URL when invoked with --test.
 */
import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Pool } from "pg"
import { loadLocalEnv } from "../lib/load-env"

async function main() {
  loadLocalEnv()
  const useTest = process.argv.includes("--test")
  const url = useTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL
  if (!url) {
    throw new Error(`${useTest ? "TEST_DATABASE_URL" : "DATABASE_URL"} is not set.`)
  }

  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" })
    console.log(`Migrations applied to ${new URL(url).pathname.slice(1)}.`)
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error("Migration failed:", error)
  process.exit(1)
})
