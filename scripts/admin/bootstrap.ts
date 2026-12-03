/**
 * One-time CLI provisioning of the first Super Admin (`npm run admin:bootstrap`).
 *
 * Reads ADMIN_BOOTSTRAP_NAME / ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD
 * from the environment, or prompts for them (the password is not echoed). It
 * refuses to run once any administrator exists — further accounts are created
 * by invitation inside the admin panel. No credentials are stored in code.
 */
import { createInterface } from "node:readline"
import { Writable } from "node:stream"
import { count, sql } from "drizzle-orm"
import { loadLocalEnv } from "../lib/load-env"

loadLocalEnv()

function ask(question: string, hidden = false): Promise<string> {
  const muted = new Writable({ write: (_chunk, _encoding, callback) => callback() })
  const rl = createInterface({ input: process.stdin, output: hidden ? muted : process.stdout, terminal: true })
  if (hidden) process.stdout.write(question)
  return new Promise((resolve) => {
    rl.question(hidden ? "" : question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write("\n")
      resolve(answer.trim())
    })
  })
}

async function main() {
  const { getDb, closeDb } = await import("@/lib/server/db/client")
  const { closeRedis } = await import("@/lib/server/redis")
  const { adminUsers } = await import("@/lib/server/db/schema")
  const { ensureAccessControlCatalog } = await import("@/lib/server/services/access-catalog")
  const { hashPassword, passwordPolicyError } = await import("@/lib/server/auth/crypto")
  const { setupSchema } = await import("@/lib/admin/validation/auth")
  const { recordAudit } = await import("@/lib/server/audit")

  const db = getDb()
  const [{ value }] = await db.select({ value: count() }).from(adminUsers)
  if (value > 0) {
    console.error("An administrator already exists. Bootstrap is disabled; invite new administrators from /admin/users.")
    process.exitCode = 1
    return
  }

  const name = process.env.ADMIN_BOOTSTRAP_NAME || (await ask("Full name: "))
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL || (await ask("E-mail: "))
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || (await ask("Password (min 12 characters): ", true))
  const parsed = setupSchema.safeParse({ setupToken: "cli", name, email, password, confirmPassword: password })
  if (!parsed.success) {
    console.error(parsed.error.issues.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`).join("\n"))
    process.exitCode = 1
    return
  }
  const policy = passwordPolicyError(parsed.data.password, { email: parsed.data.email, name: parsed.data.name })
  if (policy) {
    console.error(`Password rejected: ${policy}`)
    process.exitCode = 1
    return
  }

  const passwordHash = await hashPassword(parsed.data.password)
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(742019002)`)
    const [{ value: existing }] = await tx.select({ value: count() }).from(adminUsers)
    if (existing > 0) throw new Error("An administrator was created concurrently; aborting.")
    const { superAdminRoleId } = await ensureAccessControlCatalog(tx)
    const [user] = await tx
      .insert(adminUsers)
      .values({ name: parsed.data.name, email: parsed.data.email, passwordHash, roleId: superAdminRoleId, status: "active", passwordChangedAt: new Date() })
      .returning({ id: adminUsers.id })
    await recordAudit(tx, {
      actor: { id: user.id, email: parsed.data.email },
      action: "admin.setup_completed",
      entityType: "admin_user",
      entityId: user.id,
      summary: "Initial Super Admin provisioned from the CLI",
      request: { ip: null, userAgent: "cli:admin:bootstrap" },
    })
  })
  console.log(`Super Admin ${parsed.data.email} created. Sign in at /admin/login. Remove ADMIN_BOOTSTRAP_* and ADMIN_SETUP_TOKEN from the environment.`)
  await closeRedis()
  await closeDb()
}

main().catch((error) => {
  console.error("Bootstrap failed:", error instanceof Error ? error.message : error)
  process.exit(1)
})
