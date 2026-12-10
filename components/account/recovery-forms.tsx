"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2, MailCheck } from "lucide-react"
import { forgotPasswordAction, resetPasswordAction } from "@/app/(site)/_actions/customer-auth"
import { AuthLink, AuthNotice } from "@/components/account/auth-shell"
import { PasswordField } from "@/components/account/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FieldErrors } from "@/lib/admin/action-result"

/**
 * Forgot password.
 *
 * The confirmation is the same sentence whether or not the address has an
 * account, and it is shown before any lookup could have mattered. Saying "no
 * account found" would turn this form into a free test for whether somebody
 * banks with us.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [sent, setSent] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = await forgotPasswordAction({ email })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <MailCheck className="size-7" aria-hidden />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-ink">Check your inbox</h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            If an account exists with this e-mail address, we have sent password-reset instructions. The link expires
            in 30 minutes.
          </p>
        </div>
        <AuthLink href="/sign-in">Back to sign in</AuthLink>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      <div className="space-y-1.5">
        <label htmlFor="forgot-email" className="text-[13px] font-semibold text-ink">
          Registered e-mail
        </label>
        <Input
          id="forgot-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          placeholder="name@company.com"
          className="h-11 rounded-xl text-sm"
          required
        />
      </div>
      <Button type="submit" size="lg" className="h-11 w-full gap-2 text-sm font-bold" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        <span>{busy ? "Sending…" : "Send reset instructions"}</span>
      </Button>
    </form>
  )
}

/**
 * Choose a new password.
 *
 * On success every session for the account is already gone — including the one
 * that may have been stolen — so the only way forward is to sign in again.
 */
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [done, setDone] = React.useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})
    const result = await resetPasswordAction({ token, password, confirmPassword })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      setFieldErrors(result.fieldErrors ?? {})
      return
    }
    setDone(true)
  }

  if (done) {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="size-7" aria-hidden />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-ink">Your password has been changed</h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Every device that was signed in has been signed out. Sign in again with your new password.
          </p>
        </div>
        <Button size="sm" className="text-xs font-bold" onClick={() => router.push("/sign-in")}>
          Sign in
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="reset-password" className="text-[13px] font-semibold text-ink">
            New password
          </label>
          <span className="text-[11px] text-muted-foreground">At least 12 characters</span>
        </div>
        <PasswordField id="reset-password" value={password} onValueChange={setPassword} autoComplete="new-password" placeholder="A long passphrase is easiest" />
        {fieldErrors.password?.[0] && (
          <p role="alert" className="text-[12px] font-medium text-destructive">
            {fieldErrors.password[0]}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="reset-confirm" className="text-[13px] font-semibold text-ink">
          Confirm new password
        </label>
        <PasswordField id="reset-confirm" value={confirmPassword} onValueChange={setConfirmPassword} autoComplete="new-password" />
        {fieldErrors.confirmPassword?.[0] && (
          <p role="alert" className="text-[12px] font-medium text-destructive">
            {fieldErrors.confirmPassword[0]}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" className="h-11 w-full gap-2 text-sm font-bold" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        <span>{busy ? "Saving…" : "Set new password"}</span>
      </Button>
    </form>
  )
}
