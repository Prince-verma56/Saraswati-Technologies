import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, XCircle } from "lucide-react"
import { Container } from "@/components/layout/container"
import { AuthLink, AuthShell } from "@/components/account/auth-shell"
import { Button } from "@/components/ui/button"
import { verifyCustomerEmail } from "@/lib/server/services/customer-service"

export const metadata: Metadata = {
  title: "Verify your e-mail | Saraswati Technologies",
  robots: { index: false, follow: false },
}

export const instant = false

/**
 * The verification link lands here.
 *
 * Verification happens on the server during this render, so the link works
 * from any mail client without needing JavaScript. The token is consumed
 * exactly once; opening the same link again shows the expired message rather
 * than silently appearing to work a second time.
 */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams

  let outcome: { ok: true; name: string } | { ok: false; message: string }
  if (!token) {
    outcome = { ok: false, message: "This page needs the link from your e-mail." }
  } else {
    try {
      const customer = await verifyCustomerEmail(token)
      outcome = { ok: true, name: customer.name }
    } catch (error) {
      outcome = {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "This verification link has expired or has already been used.",
      }
    }
  }

  return (
    <div className="w-full bg-background py-12 sm:py-16">
      <Container>
        <AuthShell
          title={outcome.ok ? "Your e-mail is verified" : "We could not verify this link"}
          description={
            outcome.ok
              ? "Your account is active. You can sign in now."
              : "Verification links are single-use and expire after 24 hours."
          }
          footer={outcome.ok ? undefined : <AuthLink href="/sign-in">Back to sign in</AuthLink>}
        >
          <div className="space-y-6 text-center">
            <div
              className={`mx-auto flex size-14 items-center justify-center rounded-full ${
                outcome.ok ? "bg-emerald-100 text-emerald-600" : "bg-destructive/10 text-destructive"
              }`}
            >
              {outcome.ok ? <CheckCircle2 className="size-7" aria-hidden /> : <XCircle className="size-7" aria-hidden />}
            </div>

            {outcome.ok ? (
              <>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Welcome, <strong className="font-semibold text-ink">{outcome.name}</strong>. Sign in to track your
                  orders and download invoices.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button size="sm" className="text-xs font-bold" render={<Link href="/sign-in" />}>
                    Sign in
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs font-semibold" render={<Link href="/checkout" />}>
                    Continue to checkout
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[13px] leading-relaxed text-muted-foreground">{outcome.message}</p>
                <Button size="sm" className="text-xs font-bold" render={<Link href="/sign-in" />}>
                  Sign in to request a new link
                </Button>
              </>
            )}
          </div>
        </AuthShell>
      </Container>
    </div>
  )
}
