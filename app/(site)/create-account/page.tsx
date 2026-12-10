import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Container } from "@/components/layout/container"
import { AuthLink, AuthShell } from "@/components/account/auth-shell"
import { RegisterForm } from "@/components/account/register-form"
import { currentCustomer } from "@/lib/server/auth/customer-session"
import { safeRedirect } from "@/lib/admin/validation/customer-auth"

export const metadata: Metadata = {
  title: "Create an account | Saraswati Technologies",
  description: "Create an account to track your SAP environment orders and invoices.",
  robots: { index: false, follow: false },
}

export const instant = false

export default async function CreateAccountPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  if (await currentCustomer()) redirect(safeRedirect(next))

  return (
    <div className="w-full bg-background py-12 sm:py-16">
      <Container>
        <AuthShell
          title="Create your account"
          description="You can also check out as a guest — an account simply keeps your orders and invoices in one place."
          width="wide"
          footer={<>Already have an account? <AuthLink href={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</AuthLink></>}
        >
          <RegisterForm next={next} />
        </AuthShell>
      </Container>
    </div>
  )
}
