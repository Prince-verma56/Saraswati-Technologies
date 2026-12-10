import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { AuthLink, AuthShell } from "@/components/account/auth-shell"
import { ForgotPasswordForm } from "@/components/account/recovery-forms"

export const metadata: Metadata = {
  title: "Forgot your password | Saraswati Technologies",
  robots: { index: false, follow: false },
}

export default function ForgotPasswordPage() {
  return (
    <div className="w-full bg-background py-12 sm:py-16">
      <Container>
        <AuthShell
          title="Forgot your password?"
          description="Enter your registered e-mail address and we will send you a link to choose a new one."
          footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
        >
          <ForgotPasswordForm />
        </AuthShell>
      </Container>
    </div>
  )
}
