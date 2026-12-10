/**
 * Brings the stored e-mail templates in line with the catalogue.
 *
 * Run: npm run mail:sync-templates
 *
 * Inserts anything missing and refreshes the wording of rows no administrator
 * has edited. A template someone has edited in the admin panel is left alone.
 * Nothing is sent.
 */
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const { ensureEmailTemplates } = await import("@/lib/server/email/service")
  const changed = await ensureEmailTemplates()
  console.log(changed === 0 ? "Already in line with the catalogue." : `${changed} template(s) inserted or refreshed.`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("sync failed:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
