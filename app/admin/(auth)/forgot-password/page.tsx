import type { Metadata } from "next"
import { ForgotPasswordForm } from "@/components/admin/auth/auth-forms"
import { AuthHeading } from "@/components/admin/auth/auth-heading"
import { isMailConfigured } from "@/lib/server/mail"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Forgot password" }

export default function ForgotPasswordPage() {
  const emailConfigured = isMailConfigured()
  return (
    <div>
      <AuthHeading
        title="Reset your password"
        description={emailConfigured ? "Enter your admin e-mail and we'll send a single-use reset link." : "Enter your admin e-mail. A Super Admin will be notified to send you a reset link."}
      />
      <ForgotPasswordForm emailConfigured={emailConfigured} />
    </div>
  )
}
