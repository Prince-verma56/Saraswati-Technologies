import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { AuthLink, AuthNotice, AuthShell } from "@/components/account/auth-shell"
import { ResetPasswordForm } from "@/components/account/recovery-forms"

export const metadata: Metadata = {
  title: "Choose a new password | Saraswati Technologies",
  robots: { index: false, follow: false },
}

export const instant = false

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams

  return (
    <div className="w-full bg-background py-12 sm:py-16">
      <Container>
        <AuthShell
          title="Choose a new password"
          description="Pick something long. A passphrase of a few words is both stronger and easier to remember."
          footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
        >
          {token ? (
            <ResetPasswordForm token={token} />
          ) : (
            <AuthNotice tone="error">
              This page needs the link from your e-mail. Open the link we sent, or request a new one.
            </AuthNotice>
          )}
        </AuthShell>
      </Container>
    </div>
  )
}
