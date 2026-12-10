import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Container } from "@/components/layout/container"
import { AuthLink, AuthShell } from "@/components/account/auth-shell"
import { SignInForm } from "@/components/account/sign-in-form"
import { currentCustomer } from "@/lib/server/auth/customer-session"
import { safeRedirect } from "@/lib/admin/validation/customer-auth"

export const metadata: Metadata = {
  title: "Sign in | Saraswati Technologies",
  description: "Sign in to track your SAP environment orders and download your invoices.",
  robots: { index: false, follow: false },
}

export const instant = false

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const destination = safeRedirect(next)

  // Already signed in: send them where they were going rather than showing a
  // form that would only sign them in again.
  if (await currentCustomer()) redirect(destination)

  return (
    <div className="w-full bg-background py-12 sm:py-16">
      <Container>
        <AuthShell
          title="Sign in"
          description="Track your orders, download invoices and reuse your details at checkout."
          footer={<>New here? <AuthLink href={`/create-account${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</AuthLink></>}
        >
          <SignInForm next={next} />
        </AuthShell>
      </Container>
    </div>
  )
}
