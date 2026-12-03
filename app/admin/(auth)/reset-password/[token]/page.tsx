import type { Metadata } from "next"
import { requestTimeRendering } from "@/lib/server/auth/page-guard"
import Link from "next/link"
import { SetPasswordForm } from "@/components/admin/auth/auth-forms"
import { AuthHeading } from "@/components/admin/auth/auth-heading"
import { inspectToken } from "@/lib/server/services/auth-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" }

export default async function ResetPasswordPage({ params }: PageProps<"/admin/reset-password/[token]">) {
  await requestTimeRendering()
  const { token } = await params
  const subject = await inspectToken(token, "password_reset").catch(() => null)
  if (!subject) {
    return (
      <div>
        <AuthHeading title="This link has expired" description="Reset links work once and expire after 60 minutes. Request a new one or ask a Super Admin." />
        <Link href="/admin/forgot-password" className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-[#0f5fea]">
          Request a new link
        </Link>
      </div>
    )
  }
  return (
    <div>
      <AuthHeading
        title="Choose a new password"
        description={
          <>
            For <span className="font-semibold text-ink">{subject.email}</span>. Existing sessions will be signed out.
          </>
        }
      />
      <SetPasswordForm token={token} mode="reset" />
    </div>
  )
}
