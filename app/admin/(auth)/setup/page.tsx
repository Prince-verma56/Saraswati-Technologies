import type { Metadata } from "next"
import { requestTimeRendering } from "@/lib/server/auth/page-guard"
import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { SetupForm } from "@/components/admin/auth/auth-forms"
import { AuthHeading } from "@/components/admin/auth/auth-heading"
import { hasDatabase } from "@/lib/server/env"
import { isSetupRequired, isWebSetupEnabled } from "@/lib/server/services/auth-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "One-time setup" }

/**
 * Creates the first Super Admin. Only reachable while no administrator exists
 * AND the server has an ADMIN_SETUP_TOKEN; the server action re-checks both
 * inside a locked transaction.
 */
export default async function SetupPage() {
  await requestTimeRendering()
  const available = hasDatabase() && isWebSetupEnabled() && (await isSetupRequired())
  if (!available) {
    return (
      <div>
        <span className="mb-5 flex size-11 items-center justify-center rounded-full bg-[#eef3ff] text-primary">
          <ShieldCheck className="size-5" />
        </span>
        <AuthHeading title="Setup is not available" description="Setup has already been completed or is disabled. Administrators are added by invitation." />
        <Link href="/admin/login" className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-[#0f5fea]">
          Go to sign in
        </Link>
      </div>
    )
  }
  return (
    <div>
      <AuthHeading title="Create the first Super Admin" description="A one-time step. This page closes permanently once the account exists." />
      <SetupForm />
    </div>
  )
}
