/**
 * Opens Drizzle Studio against the local database.
 *
 * Run: npm run db:studio
 *
 * ## Why this wrapper exists
 *
 * `drizzle-kit studio` reads `DATABASE_URL` from the process environment, and
 * this project keeps it in `.env.local`, which drizzle-kit does not read. So
 * the environment is loaded the same way every other script here loads it, and
 * then drizzle-kit is handed a process that already has what it needs.
 *
 * Studio is a browser interface over the Postgres wire protocol. Pointing a
 * browser straight at port 5440 — the link Docker Desktop offers — cannot
 * work: Postgres is not an HTTP server, so it closes the connection and the
 * browser reports an empty response.
 */
import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set in .env.local or .env. Nothing to connect to.")
  process.exit(1)
}

const { hostname, port, pathname } = new URL(process.env.DATABASE_URL)
console.log(`Drizzle Studio → ${hostname}:${port}${pathname}`)
console.log("Opening https://local.drizzle.studio — press Ctrl+C to stop.\n")

/**
 * drizzle-kit's own entry point, run by this Node.
 *
 * Not `npx`, and not a shell. Windows ships drizzle-kit as `drizzle-kit.cmd`,
 * which Node refuses to spawn directly since the CVE-2024-27980 fix, and
 * reaching for `shell: true` to get around that concatenates the arguments
 * unescaped — which matters here, because this repository's own path contains
 * spaces. Resolving the package's `bin` and handing it to `process.execPath`
 * avoids both, and works the same on every platform.
 *
 * The path is read from the package's own manifest rather than resolved as a
 * subpath, because drizzle-kit's `exports` map does not publish its `bin`.
 */
const packageDirectory = path.dirname(require.resolve("drizzle-kit"))
const manifest = JSON.parse(readFileSync(path.join(packageDirectory, "package.json"), "utf8")) as {
  bin?: string | Record<string, string>
}
const binField = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.["drizzle-kit"]
if (!binField) {
  console.error("drizzle-kit does not declare an executable. Is it installed?")
  process.exit(1)
}
const binary = path.join(packageDirectory, binField)

const child = spawn(process.execPath, [binary, "studio", ...process.argv.slice(2)], {
  stdio: "inherit",
})

child.on("exit", (code) => process.exit(code ?? 0))
