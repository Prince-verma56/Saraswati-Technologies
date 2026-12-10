"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { resendVerificationAction, signInAction } from "@/app/(site)/_actions/customer-auth"
import { AuthLink, AuthNotice } from "@/components/account/auth-shell"
import { PasswordField } from "@/components/account/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/**
 * Sign in.
 *
 * The failure message is deliberately the same for a wrong password and an
 * unknown address — the server answers identically, and the form must not
 * undo that by being more helpful. The one exception is an unverified
 * account, which only appears once the password was correct, so it reveals
 * nothing the person did not already know.
 */
export function SignInForm({ next }: { next?: string }) {
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [remember, setRemember] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [resent, setResent] = React.useState(false)

  const needsVerification = error !== null && /verify your e-mail/i.test(error)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setResent(false)
    const result = await signInAction({ email, password, remember, next })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.push(result.data?.redirectTo ?? "/account")
    router.refresh()
  }

  async function resend() {
    setBusy(true)
    await resendVerificationAction({ email })
    setBusy(false)
    setResent(true)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      {resent && (
        <AuthNotice tone="success">
          If that address needs verifying, a new link is on its way. It expires in 24 hours.
        </AuthNotice>
      )}

      {needsVerification && !resent && (
        <Button type="button" variant="outline" size="sm" className="w-full text-xs font-semibold" onClick={() => void resend()} disabled={busy}>
          Send the verification link again
        </Button>
      )}

      <div className="space-y-1.5">
        <label htmlFor="signin-email" className="text-[13px] font-semibold text-ink">
          Business e-mail
        </label>
        <Input
          id="signin-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          placeholder="name@company.com"
          className="h-11 rounded-xl text-sm"
          required
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="signin-password" className="text-[13px] font-semibold text-ink">
            Password
          </label>
          <AuthLink href="/forgot-password">Forgot password?</AuthLink>
        </div>
        <PasswordField id="signin-password" value={password} onValueChange={setPassword} autoComplete="current-password" />
      </div>

      <label className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          className="size-4 accent-[var(--color-primary)]"
        />
        Keep me signed in on this device
      </label>

      <Button type="submit" size="lg" className="h-11 w-full gap-2 text-sm font-bold" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        <span>{busy ? "Signing in…" : "Sign in"}</span>
      </Button>
    </form>
  )
}
