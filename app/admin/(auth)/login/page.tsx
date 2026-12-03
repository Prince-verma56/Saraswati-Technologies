import type { Metadata } from "next"
import { requestTimeRendering } from "@/lib/server/auth/page-guard"
import Link from "next/link"
import { redirect } from "next/navigation"
import { CheckCircle2, Info } from "lucide-react"
import { LoginForm } from "@/components/admin/auth/auth-forms"
import { AuthHeading, AuthNotice } from "@/components/admin/auth/auth-heading"
import { getCurrentAdmin, safeAdminPath } from "@/lib/server/auth/guards"
import { hasDatabase } from "@/lib/server/env"
import { isSetupRequired, isWebSetupEnabled } from "@/lib/server/services/auth-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Sign in" }

const NOTICES: Record<string, string> = {
  signedOut: "You have been signed out.",
  activated: "Your account is active. Sign in with your new password.",
  reset: "Your password has been reset. Sign in with the new password.",
}

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  await requestTimeRendering()
  const params = await searchParams
  const next = typeof params.next === "string" ? safeAdminPath(params.next) : undefined

  if (!hasDatabase()) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">Admin unavailable</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          The database is not configured on this server. Set <code className="rounded bg-[#eef2f8] px-1 font-mono text-[12px]">DATABASE_URL</code> as described in <code className="rounded bg-[#eef2f8] px-1 font-mono text-[12px]">.env.example</code>.
        </p>
      </div>
    )
  }

  if (await getCurrentAdmin()) redirect(next ?? "/admin")
  const setupNeeded = (await isSetupRequired()) && isWebSetupEnabled()
  const notice = Object.keys(NOTICES).find((key) => params[key])

  return (
    <div>
      <AuthHeading title="Welcome back" description="Sign in to the Saraswati Technologies admin control center." />
      {notice && (
        <AuthNotice tone="success">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" /> {NOTICES[notice]}
          </span>
        </AuthNotice>
      )}
      {setupNeeded && (
        <AuthNotice tone="info">
          <span className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              No administrator exists yet.{" "}
              <Link href="/admin/setup" className="font-semibold underline">
                Complete the one-time setup
              </Link>
              .
            </span>
          </span>
        </AuthNotice>
      )}
      <LoginForm next={next} />
    </div>
  )
}
