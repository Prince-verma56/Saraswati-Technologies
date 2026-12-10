/**
 * Applies pending SQL migrations from /drizzle (`npm run db:migrate`).
 * Uses DATABASE_URL, or TEST_DATABASE_URL when invoked with --test.
 *
 * ## Why this verifies afterwards
 *
 * The migrator decides what is pending by comparing each journal entry's
 * `when` against the newest timestamp already recorded, and it applies nothing
 * whose stamp is older than that — without saying so. `drizzle-kit generate`
 * stamps a new migration with the current clock, so a journal whose entries
 * were dated by hand (as the ones here are) can easily end up with a new
 * migration that sorts *before* the last applied one. It is then skipped in
 * silence and the command still reports success, which is the worst possible
 * combination: the schema is unchanged and the deploy looks fine.
 *
 * So after migrating, every journal entry is checked against what the database
 * actually recorded, and anything missing is reported as a failure. A new
 * migration must carry a `when` greater than every earlier entry.
 */
import { readFileSync } from "node:fs"
import path from "node:path"
import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Pool } from "pg"
import { loadLocalEnv } from "../lib/load-env"

interface JournalEntry {
  idx: number
  when: number
  tag: string
}

function readJournal(): JournalEntry[] {
  const file = path.resolve("drizzle", "meta", "_journal.json")
  const journal = JSON.parse(readFileSync(file, "utf8")) as { entries: JournalEntry[] }
  return journal.entries
}

/** Entries whose stamp is not greater than every earlier one would be skipped. */
function outOfOrder(entries: JournalEntry[]): JournalEntry[] {
  const bad: JournalEntry[] = []
  let highest = -Infinity
  for (const entry of entries) {
    if (entry.when <= highest) bad.push(entry)
    highest = Math.max(highest, entry.when)
  }
  return bad
}

async function main() {
  loadLocalEnv()
  const useTest = process.argv.includes("--test")
  const url = useTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL
  if (!url) {
    throw new Error(`${useTest ? "TEST_DATABASE_URL" : "DATABASE_URL"} is not set.`)
  }

  const entries = readJournal()
  const misordered = outOfOrder(entries)
  if (misordered.length > 0) {
    throw new Error(
      `These migrations are stamped earlier than one before them and would be skipped silently: ` +
        `${misordered.map((entry) => entry.tag).join(", ")}. ` +
        `Raise their "when" in drizzle/meta/_journal.json above every earlier entry.`
    )
  }

  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    const db = drizzle({ client: pool })
    await migrate(db, { migrationsFolder: "drizzle" })

    // Trust, then verify: the migrator's success does not prove anything ran.
    const { rows } = await pool.query<{ created_at: string }>(
      `select created_at from drizzle.__drizzle_migrations`
    )
    const applied = new Set(rows.map((row) => Number(row.created_at)))
    const missing = entries.filter((entry) => !applied.has(entry.when))
    if (missing.length > 0) {
      throw new Error(
        `The migrator reported success but did not apply: ${missing.map((entry) => entry.tag).join(", ")}.`
      )
    }

    console.log(`Migrations applied to ${new URL(url).pathname.slice(1)}. ${entries.length} in the journal, all recorded.`)
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error("Migration failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
