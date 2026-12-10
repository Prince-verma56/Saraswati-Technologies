"use client"

import * as React from "react"
import { Loader2, MailCheck } from "lucide-react"
import { registerAction, resendVerificationAction } from "@/app/(site)/_actions/customer-auth"
import { AuthNotice } from "@/components/account/auth-shell"
import { PasswordField } from "@/components/account/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FieldErrors } from "@/lib/admin/action-result"

/**
 * Create an account.
 *
 * On success it shows "check your inbox" rather than signing anybody in —
 * registration proves nothing about who owns the address until the link is
 * opened. The same screen appears whether or not the address was already
 * registered, because the server gives the same answer either way.
 */
export function RegisterForm({ next }: { next?: string }) {
  const [values, setValues] = React.useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    password: "",
    confirmPassword: "",
    website: "",
  })
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})
  const [sentTo, setSentTo] = React.useState<string | null>(null)
  const [resent, setResent] = React.useState(false)

  const set = (key: keyof typeof values) => (value: string) =>
    setValues((current) => ({ ...current, [key]: value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})
    const result = await registerAction(values)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      setFieldErrors(result.fieldErrors ?? {})
      return
    }
    setSentTo(result.data?.email ?? values.email)
  }

  if (sentTo) {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <MailCheck className="size-7" aria-hidden />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-ink">Check your inbox</h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            If this address can be registered, we have sent a verification link to{" "}
            <strong className="font-semibold text-ink">{sentTo}</strong>. It expires in 24 hours.
          </p>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Nothing arrived? Check spam, or send it again below.
          </p>
        </div>
        {resent ? (
          <AuthNotice tone="success">Sent again, if the address needs verifying.</AuthNotice>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs font-semibold"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void resendVerificationAction({ email: sentTo }).then(() => {
                setBusy(false)
                setResent(true)
              })
            }}
          >
            Send the link again
          </Button>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <AuthNotice tone="error">{error}</AuthNotice>}

      {/* Honeypot: off-screen and not announced; people never reach it. */}
      <div aria-hidden className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="reg-website">Leave this blank</label>
        <input id="reg-website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(event) => set("website")(event.target.value)} />
      </div>

      <Field id="reg-name" label="Full name" error={fieldErrors.name?.[0]}>
        <Input id="reg-name" value={values.name} onChange={(event) => set("name")(event.target.value)} autoComplete="name" placeholder="Your name" className="h-11 rounded-xl text-sm" required />
      </Field>

      <Field id="reg-email" label="Business e-mail" error={fieldErrors.email?.[0]}>
        <Input id="reg-email" type="email" value={values.email} onChange={(event) => set("email")(event.target.value)} autoComplete="email" placeholder="name@company.com" className="h-11 rounded-xl text-sm" required />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="reg-company" label="Company" hint="Optional" error={fieldErrors.company?.[0]}>
          <Input id="reg-company" value={values.company} onChange={(event) => set("company")(event.target.value)} autoComplete="organization" placeholder="Your organisation" className="h-11 rounded-xl text-sm" />
        </Field>
        <Field id="reg-phone" label="Phone" hint="Optional" error={fieldErrors.phone?.[0]}>
          <Input id="reg-phone" type="tel" value={values.phone} onChange={(event) => set("phone")(event.target.value)} autoComplete="tel" placeholder="+91 XXXXX XXXXX" className="h-11 rounded-xl text-sm" />
        </Field>
      </div>

      <Field id="reg-password" label="Password" hint="At least 12 characters" error={fieldErrors.password?.[0]}>
        <PasswordField id="reg-password" value={values.password} onValueChange={set("password")} autoComplete="new-password" placeholder="A long passphrase is easiest" />
      </Field>

      <Field id="reg-confirm" label="Confirm password" error={fieldErrors.confirmPassword?.[0]}>
        <PasswordField id="reg-confirm" value={values.confirmPassword} onValueChange={set("confirmPassword")} autoComplete="new-password" />
      </Field>

      <Button type="submit" size="lg" className="h-11 w-full gap-2 text-sm font-bold" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        <span>{busy ? "Creating your account…" : "Create account"}</span>
      </Button>
      <input type="hidden" value={next ?? ""} readOnly />
    </form>
  )
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold text-ink">
          {label}
        </label>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-[12px] font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
