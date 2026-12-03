import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { parseEnv } from "node:util"

/**
 * Loads `.env.local` then `.env` for CLI scripts, mirroring Next.js precedence.
 * Values already present in the process environment always win.
 */
export function loadLocalEnv() {
  for (const file of [".env.local", ".env"]) {
    const fullPath = path.resolve(file)
    if (!existsSync(fullPath)) continue
    const values = parseEnv(readFileSync(fullPath, "utf8"))
    for (const [key, value] of Object.entries(values)) {
      if (process.env[key] === undefined && value !== undefined) process.env[key] = value
    }
  }
}
