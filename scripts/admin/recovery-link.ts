/**
 * Break-glass recovery (`npm run admin:recovery-link -- --email you@company.com`).
 * Prints a single-use, 60-minute password reset link for an active
 * administrator. Requires shell + database access, so it is intended for the
 * server operator when no other Super Admin can issue a link. Audited.
 */
import { eq } from "drizzle-orm"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

async function main() {
  const index = process.argv.indexOf("--email")
  const email = index > -1 ? process.argv[index + 1]?.trim().toLowerCase() : undefined
  if (!email) {
    console.error("Usage: npm run admin:recovery-link -- --email <administrator e-mail>")
    process.exitCode = 1
    return
  }
  const { getDb, closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  const { adminUsers } = await import("@/lib/server/db/schema")
  const { issueToken } = await import("@/lib/server/services/auth-service")
  const { recordAudit } = await import("@/lib/server/audit")

  const db = getDb()
  const [user] = await db.select({ id: adminUsers.id, status: adminUsers.status }).from(adminUsers).where(eq(adminUsers.email, email))
  if (!user || user.status !== "active") {
    console.error("No active administrator with that e-mail.")
    process.exitCode = 1
  } else {
    const link = await db.transaction(async (tx) => {
      const issued = await issueToken(tx, user.id, "password_reset", null)
      await recordAudit(tx, {
        actor: null,
        action: "admin.password_reset_issued",
        entityType: "admin_user",
        entityId: user.id,
        summary: `Issued a password reset link for ${email} from the CLI`,
        request: { ip: null, userAgent: "cli:admin:recovery-link" },
      })
      return issued
    })
    console.log(`Reset link (single use, expires ${link.expiresAt.toISOString()}):\n${link.url}`)
  }
  await closeRedis()
  await closeDb()
}

main().catch((error) => {
  console.error("Failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
