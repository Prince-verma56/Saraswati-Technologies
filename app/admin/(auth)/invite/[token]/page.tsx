import type { Metadata } from "next"
import { requestTimeRendering } from "@/lib/server/auth/page-guard"
import { SetPasswordForm } from "@/components/admin/auth/auth-forms"
import { AuthHeading } from "@/components/admin/auth/auth-heading"
import { inspectToken } from "@/lib/server/services/auth-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Activate your account", referrer: "no-referrer" }

export default async function InvitePage({ params }: PageProps<"/admin/invite/[token]">) {
  await requestTimeRendering()
  const { token } = await params
  const subject = await inspectToken(token, "invite").catch(() => null)
  if (!subject) {
    return (
      <AuthHeading
        title="Invitation unavailable"
        description="This invitation has expired, was already used, or was replaced by a newer one. Ask the administrator who invited you for a new link."
      />
    )
  }
  return (
    <div>
      <AuthHeading
        title={`Welcome, ${subject.name.split(" ")[0]}`}
        description={
          <>
            Set a password for <span className="font-semibold text-ink">{subject.email}</span> to activate your account.
          </>
        }
      />
      <SetPasswordForm token={token} mode="invite" />
    </div>
  )
}
