/**
 * A psql prompt on the local database, inside the container.
 *
 * Run: npm run db:shell
 *      npm run db:shell -- -c "select count(*) from orders"
 *
 * ## Why it goes through the container
 *
 * `psql` does not have to be installed on this machine: the Postgres image
 * already carries it. The password is read from `DATABASE_URL` and handed to
 * the container as an environment variable, so it is never typed, echoed, or
 * stored anywhere new.
 */
import { spawn } from "node:child_process"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

const raw = process.env.DATABASE_URL
if (!raw) {
  console.error("DATABASE_URL is not set in .env.local or .env.")
  process.exit(1)
}

const url = new URL(raw)
const database = url.pathname.replace(/^\//, "")
const user = decodeURIComponent(url.username)

/**
 * Which container holds it.
 *
 * The compose project is `saraswati`, so the service lands at
 * `saraswati-postgres-1`. Overridable for anyone running a different stack.
 */
const container = process.env.POSTGRES_CONTAINER ?? "saraswati-postgres-1"

const extra = process.argv.slice(2)
console.log(`psql → ${container} · ${user}@${database}`)
if (extra.length === 0) console.log("Type \\dt to list tables, \\d <table> to describe one, \\q to quit.\n")

// `-it` demands a real terminal. Asking for one when stdin is a pipe — a
// script, a CI step, `npm run db:shell -- -c "..."` from a tool — fails with
// "cannot attach stdin to a TTY-enabled container", which reads like a Docker
// fault rather than the wrong flag.
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)

const child = spawn(
  "docker",
  [
    "exec",
    ...(interactive ? ["-it"] : ["-i"]),
    "-e",
    `PGPASSWORD=${decodeURIComponent(url.password)}`,
    container,
    "psql",
    "-U",
    user,
    "-d",
    database,
    ...extra,
  ],
  { stdio: "inherit", shell: false }
)

child.on("error", (error) => {
  console.error(`Could not run docker: ${error.message}`)
  console.error("Is Docker Desktop running, and is the container named something else? Set POSTGRES_CONTAINER.")
  process.exit(1)
})
child.on("exit", (code) => process.exit(code ?? 0))
