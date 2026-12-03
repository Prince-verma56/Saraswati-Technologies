"use client"

import * as React from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, UserRound, type LucideIcon } from "lucide-react"
import type { z } from "zod"
import { Button } from "@/components/ui/button"
import { acceptInvitationAction, changePasswordAction, forgotPasswordAction, loginAction, resetPasswordAction, setupAction } from "@/app/admin/_actions/auth"
import type { ActionResult, FieldErrors } from "@/lib/admin/action-result"
import { changePasswordSchema, forgotPasswordSchema, loginSchema, setPasswordSchema, setupSchema } from "@/lib/admin/validation/auth"
import { cn } from "@/lib/utils"
import { FieldShell, FormError, inputClass } from "../ui/fields"

function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of error.issues) (errors[issue.path.join(".")] ??= []).push(issue.message)
  return errors
}

/** Shared submit flow: validate locally for instant feedback, then let the server decide. */
function useAuthSubmit<S extends z.ZodType>(schema: S, action: (input: unknown) => Promise<ActionResult>, onSuccess?: () => void) {
  const [pending, startTransition] = React.useTransition()
  const [errors, setErrors] = React.useState<FieldErrors>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState<string | null>(null)

  const submit = (values: z.input<S>) => {
    setFormError(null)
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error))
      return
    }
    setErrors({})
    startTransition(async () => {
      const result = await action(values)
      if (!result) return
      if (result.ok) {
        setSuccess(result.message ?? "Done.")
        onSuccess?.()
      } else {
        setFormError(result.error)
        setErrors(result.fieldErrors ?? {})
      }
    })
  }
  return { submit, pending, errors, formError, success }
}

// ── Minimal pill controls for the sign-in screens ────────────────────────────

const pillInput =
  "h-12 w-full rounded-full border border-[#e3e7ef] [@media(max-height:820px)]:h-11 bg-[#f7f8fb] pl-[3.4rem] pr-5 text-[14.5px] text-ink outline-none transition-[border-color,background-color,box-shadow] placeholder:text-[#9aa3b5] hover:border-[#d3d9e5] focus-visible:border-primary/50 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-primary/10 aria-invalid:border-destructive/60 aria-invalid:bg-white"

/**
 * Pill field with a leading icon and divider. The label is visually hidden
 * (the placeholder and icon carry the meaning) but remains for screen readers;
 * errors are announced and linked with aria-describedby.
 * suppressHydrationWarning: password managers and e-mail extensions inject
 * attributes into credential inputs before React hydrates.
 */
function PillField({
  id,
  label,
  icon: Icon,
  error,
  hint,
  trailing,
  ...props
}: Omit<React.ComponentProps<"input">, "id"> & { id: string; label: string; icon: LucideIcon; error?: string; hint?: string; trailing?: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Icon aria-hidden="true" className="pointer-events-none absolute left-5 top-1/2 size-[18px] -translate-y-1/2 text-[#8b95a9]" />
        <span aria-hidden="true" className="pointer-events-none absolute left-[2.75rem] top-1/2 h-5 w-px -translate-y-1/2 bg-[#dde2eb]" />
        <input
          suppressHydrationWarning
          id={id}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cn(pillInput, trailing && "pr-14")}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 pl-5 text-[12.5px] font-medium text-destructive">
          <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="pl-5 text-[12.5px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function PillPassword({ id, label, value, onChange, autoComplete, error, hint, placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; autoComplete: string; error?: string; hint?: string; placeholder: string }) {
  const [visible, setVisible] = React.useState(false)
  return (
    <PillField
      id={id}
      label={label}
      icon={LockKeyhole}
      type={visible ? "text" : "password"}
      value={value}
      placeholder={placeholder}
      autoComplete={autoComplete}
      maxLength={128}
      onChange={(event) => onChange(event.target.value)}
      error={error}
      hint={hint}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute right-2.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#8b95a9] transition-colors hover:bg-[#eef1f6] hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      }
    />
  )
}

function PillButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary [@media(max-height:820px)]:h-11 text-[15px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(23,107,255,0.75)] transition-[background-color,transform,box-shadow] hover:bg-[#0f5fea] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25"
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

function AuthAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-destructive/[0.07] px-4 py-3 text-[13.5px] text-destructive">
      <AlertCircle aria-hidden="true" className="mt-px size-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

function strength(password: string): { score: number; label: string } {
  let score = 0
  if (password.length >= 12) score++
  if (password.length >= 16) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  const label = password.length === 0 ? "" : password.length < 12 ? "Too short" : score >= 4 ? "Strong" : score >= 3 ? "Good" : "Fair"
  return { score, label }
}

function StrengthMeter({ password }: { password: string }) {
  if (!password) return null
  const meter = strength(password)
  return (
    <div className="flex items-center gap-2 px-5" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3, 4].map((index) => (
          <span key={index} className={cn("h-1 flex-1 rounded-full", index < meter.score ? (meter.score >= 4 ? "bg-emerald-500" : meter.score >= 3 ? "bg-primary" : "bg-amber-500") : "bg-[#e3e8f2]")} />
        ))}
      </div>
      <span className="w-16 text-right text-[11.5px] font-medium text-muted-foreground">{meter.label}</span>
    </div>
  )
}

function NewPasswordPills({ values, errors, onChange }: { values: { password: string; confirmPassword: string }; errors: FieldErrors; onChange: (password: string, confirm: string) => void }) {
  return (
    <>
      <PillPassword
        id="new-password"
        label="New password"
        placeholder="New password (12+ characters)"
        value={values.password}
        onChange={(value) => onChange(value, values.confirmPassword)}
        autoComplete="new-password"
        error={errors.password?.[0]}
      />
      <StrengthMeter password={values.password} />
      <PillPassword
        id="confirm-password"
        label="Confirm password"
        placeholder="Confirm password"
        value={values.confirmPassword}
        onChange={(value) => onChange(values.password, value)}
        autoComplete="new-password"
        error={errors.confirmPassword?.[0]}
      />
    </>
  )
}

// ── Screens ──────────────────────────────────────────────────────────────────

export function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [remember, setRemember] = React.useState(false)
  const { submit, pending, errors, formError } = useAuthSubmit(loginSchema, loginAction)

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit({ email, password, remember, next })
      }}
      className="space-y-3"
    >
      <AuthAlert message={formError} />
      <PillField
        id="email"
        label="E-mail"
        icon={Mail}
        type="email"
        autoComplete="username"
        inputMode="email"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email?.[0]}
        autoFocus
      />
      <PillPassword id="password" label="Password" placeholder="Password" value={password} onChange={setPassword} autoComplete="current-password" error={errors.password?.[0]} />
      <div className="flex items-center justify-between gap-3 px-2 pb-1 text-[13px]">
        <label className="flex cursor-pointer items-center gap-2 text-body">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="size-4 rounded border-[#c8d2e4] accent-primary" />
          Keep me signed in
        </label>
        <Link href="/admin/forgot-password" className="font-medium text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <PillButton pending={pending}>{pending ? "Signing in…" : "Sign in"}</PillButton>
      <p className="pt-1 text-center text-[12.5px] text-muted-foreground">On a shared computer, leave “keep me signed in” off.</p>
    </form>
  )
}

export function SetupForm() {
  const [values, setValues] = React.useState({ setupToken: "", name: "", email: "", password: "", confirmPassword: "" })
  const { submit, pending, errors, formError } = useAuthSubmit(setupSchema, setupAction)
  const set = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) => setValues((current) => ({ ...current, [key]: event.target.value }))
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); submit(values) }} className="space-y-3">
      <AuthAlert message={formError} />
      <PillField id="setupToken" label="Setup token" icon={KeyRound} type="password" autoComplete="off" placeholder="Setup token" value={values.setupToken} onChange={set("setupToken")} error={errors.setupToken?.[0]} hint="ADMIN_SETUP_TOKEN from the server configuration." />
      <PillField id="name" label="Full name" icon={UserRound} autoComplete="name" placeholder="Full name" value={values.name} onChange={set("name")} error={errors.name?.[0]} />
      <PillField id="setup-email" label="E-mail" icon={Mail} type="email" autoComplete="username" placeholder="you@company.com" value={values.email} onChange={set("email")} error={errors.email?.[0]} />
      <NewPasswordPills values={values} errors={errors} onChange={(password, confirmPassword) => setValues((current) => ({ ...current, password, confirmPassword }))} />
      <PillButton pending={pending}>Create Super Admin</PillButton>
    </form>
  )
}

export function SetPasswordForm({ token, mode }: { token: string; mode: "invite" | "reset" }) {
  const [values, setValues] = React.useState({ password: "", confirmPassword: "" })
  const { submit, pending, errors, formError } = useAuthSubmit(setPasswordSchema, mode === "invite" ? acceptInvitationAction : resetPasswordAction)
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); submit({ token, ...values }) }} className="space-y-3">
      <AuthAlert message={formError} />
      <NewPasswordPills values={values} errors={errors} onChange={(password, confirmPassword) => setValues({ password, confirmPassword })} />
      <PillButton pending={pending}>{mode === "invite" ? "Activate account" : "Set new password"}</PillButton>
    </form>
  )
}

export function ForgotPasswordForm({ emailConfigured }: { emailConfigured: boolean }) {
  const [email, setEmail] = React.useState("")
  const { submit, pending, errors, formError, success } = useAuthSubmit(forgotPasswordSchema, forgotPasswordAction)
  if (success) {
    return (
      <div role="status" className="rounded-3xl bg-emerald-50 p-5 text-[14px] leading-relaxed text-emerald-900">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="size-4" /> Request received
        </p>
        <p className="mt-1.5">
          {emailConfigured
            ? "If that address belongs to an active administrator, a reset link is on its way. It expires in 60 minutes."
            : "If that address belongs to an active administrator, a Super Admin has been notified and will send you a reset link."}
        </p>
        <Link href="/admin/login" className="mt-3 inline-block font-semibold text-emerald-800 underline">
          Back to sign in
        </Link>
      </div>
    )
  }
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); submit({ email }) }} className="space-y-3">
      <AuthAlert message={formError} />
      <PillField id="forgot-email" label="Your admin e-mail" icon={Mail} type="email" autoComplete="username" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email?.[0]} autoFocus />
      <PillButton pending={pending}>Request password reset</PillButton>
      <p className="pt-1 text-center text-[13px]">
        <Link href="/admin/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  )
}

// ── Inside the admin panel (standard field style) ────────────────────────────

function PanelPasswordInput({ id, value, onChange, autoComplete, invalid }: { id: string; value: string; onChange: (value: string) => void; autoComplete: string; invalid?: boolean }) {
  const [visible, setVisible] = React.useState(false)
  return (
    <div className="relative">
      <input
        suppressHydrationWarning
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid || undefined}
        maxLength={128}
        className={cn(inputClass, "h-11 pr-11")}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[#f1f4f9] hover:text-ink"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

export function ChangePasswordForm() {
  const [values, setValues] = React.useState({ currentPassword: "", password: "", confirmPassword: "" })
  const { submit, pending, errors, formError, success } = useAuthSubmit(changePasswordSchema, changePasswordAction, () =>
    setValues({ currentPassword: "", password: "", confirmPassword: "" })
  )
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); submit(values) }} className="max-w-md space-y-4">
      <FormError message={formError} />
      {success && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800">
          <CheckCircle2 className="size-4" /> {success}
        </p>
      )}
      <FieldShell id="current-password" label="Current password" error={errors.currentPassword?.[0]}>
        <PanelPasswordInput id="current-password" value={values.currentPassword} onChange={(value) => setValues((current) => ({ ...current, currentPassword: value }))} autoComplete="current-password" invalid={Boolean(errors.currentPassword)} />
      </FieldShell>
      <FieldShell id="panel-new-password" label="New password" error={errors.password?.[0]} hint="At least 12 characters. A memorable phrase works well.">
        <PanelPasswordInput id="panel-new-password" value={values.password} onChange={(value) => setValues((current) => ({ ...current, password: value }))} autoComplete="new-password" invalid={Boolean(errors.password)} />
      </FieldShell>
      <FieldShell id="panel-confirm-password" label="Confirm password" error={errors.confirmPassword?.[0]}>
        <PanelPasswordInput id="panel-confirm-password" value={values.confirmPassword} onChange={(value) => setValues((current) => ({ ...current, confirmPassword: value }))} autoComplete="new-password" invalid={Boolean(errors.confirmPassword)} />
      </FieldShell>
      <Button type="submit" disabled={pending} className="rounded-lg">
        {pending && <Loader2 className="size-4 animate-spin" />}
        Update password
      </Button>
    </form>
  )
}
