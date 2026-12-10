"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, Loader2, LogOut } from "lucide-react"
import { changePasswordAction, signOutAction, updateProfileAction } from "@/app/(site)/_actions/customer-auth"
import { AuthNotice } from "@/components/account/auth-shell"
import { PasswordField } from "@/components/account/password-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatRupees } from "@/lib/pricing/format"
import { cn } from "@/lib/utils"

/**
 * The customer's own account.
 *
 * Everything shown here was fetched on the server for the signed-in customer:
 * the component receives data, never an id it could use to ask for somebody
 * else's. Changing the password signs every device out, including this one, so
 * the screen says so and sends the person back to sign in.
 */

export interface AccountOrder {
  id: string
  orderNumber: string
  status: string
  mode: string
  totalAmount: number
  placedAt: string | null
  accessToken: string
}

const PAID = new Set(["paid", "processing", "provisioning", "completed"])

export function AccountDashboard({
  customer,
  orders,
}: {
  customer: { name: string; email: string; phone: string; company: string; emailVerified: boolean; memberSince: string }
  orders: AccountOrder[]
}) {
  const [tab, setTab] = React.useState<"orders" | "profile" | "security">("orders")

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-border/80 bg-white p-6 shadow-2xs sm:p-7">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Your account</p>
          <h1 className="mt-1 truncate text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{customer.name}</h1>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{customer.email}</p>
          <p className="mt-2 text-[11.5px] text-muted-foreground">Member since {customer.memberSince}</p>
        </div>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="sm" className="gap-1.5 text-xs font-semibold">
            <LogOut className="size-3.5" aria-hidden />
            Sign out
          </Button>
        </form>
      </header>

      <nav aria-label="Account sections" className="flex flex-wrap gap-1.5">
        {(
          [
            ["orders", `Orders${orders.length > 0 ? ` (${orders.length})` : ""}`],
            ["profile", "Profile"],
            ["security", "Security"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-current={tab === key ? "page" : undefined}
            className={cn(
              "rounded-xl border px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              tab === key ? "border-primary bg-primary text-white" : "border-border bg-white text-muted-foreground hover:text-ink"
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "orders" && <OrdersPanel orders={orders} />}
      {tab === "profile" && <ProfilePanel customer={customer} />}
      {tab === "security" && <SecurityPanel />}
    </div>
  )
}

function OrdersPanel({ orders }: { orders: AccountOrder[] }) {
  if (orders.length === 0) {
    return (
      <section className="rounded-3xl border border-border/80 bg-white p-10 text-center shadow-2xs">
        <h2 className="text-base font-bold text-ink">No orders yet</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
          When you place an order it will appear here, with its invoice.
        </p>
        <Button size="sm" className="mt-5 text-xs font-bold" render={<Link href="/products" />}>
          Browse SAP systems
        </Button>
      </section>
    )
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-border/80 bg-white shadow-2xs">
      <ul className="divide-y divide-border/60">
        {orders.map((order) => {
          const paid = PAID.has(order.status)
          return (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-ink">{order.orderNumber}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide",
                      paid ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    )}
                  >
                    {order.status.replace(/_/g, " ")}
                  </span>
                  {order.mode === "demo" && (
                    <span className="rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground">
                      Demo
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  {order.placedAt
                    ? new Date(order.placedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
                    : "—"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold tabular-nums text-ink">{formatRupees(order.totalAmount)}</span>
                <Button variant="outline" size="sm" className="text-xs font-semibold" render={<Link href={`/orders/${order.accessToken}`} />}>
                  View
                </Button>
                {paid && (
                  <Button size="sm" className="gap-1.5 text-xs font-bold" render={<a href={`/api/orders/${order.accessToken}/invoice`} />}>
                    <Download className="size-3.5" aria-hidden />
                    Invoice
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ProfilePanel({
  customer,
}: {
  customer: { name: string; email: string; phone: string; company: string; emailVerified: boolean }
}) {
  const router = useRouter()
  const [values, setValues] = React.useState({ name: customer.name, phone: customer.phone, company: customer.company })
  const [busy, setBusy] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSaved(false)
    const result = await updateProfileAction(values)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setSaved(true)
    router.refresh()
  }

  return (
    <section className="space-y-5 rounded-3xl border border-border/80 bg-white p-6 shadow-2xs sm:p-7">
      <h2 className="text-base font-bold text-ink">Your details</h2>
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      {saved && <AuthNotice tone="success">Your details have been saved.</AuthNotice>}

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="acct-name" className="text-[13px] font-semibold text-ink">Full name</label>
          <Input id="acct-name" value={values.name} onChange={(event) => setValues((v) => ({ ...v, name: event.target.value }))} className="h-11 rounded-xl text-sm" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="acct-company" className="text-[13px] font-semibold text-ink">Company</label>
            <Input id="acct-company" value={values.company} onChange={(event) => setValues((v) => ({ ...v, company: event.target.value }))} className="h-11 rounded-xl text-sm" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="acct-phone" className="text-[13px] font-semibold text-ink">Phone</label>
            <Input id="acct-phone" type="tel" value={values.phone} onChange={(event) => setValues((v) => ({ ...v, phone: event.target.value }))} className="h-11 rounded-xl text-sm" />
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-surface/50 px-4 py-3">
          <p className="text-[12px] font-semibold text-ink">E-mail address</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{customer.email}</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
            Your address is verified and is how we reach you about orders. To change it, contact support so we can
            verify the new one.
          </p>
        </div>

        <Button type="submit" size="sm" className="gap-2 text-xs font-bold" disabled={busy}>
          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          <span>{busy ? "Saving…" : "Save changes"}</span>
        </Button>
      </form>
    </section>
  )
}

function SecurityPanel() {
  const router = useRouter()
  const [values, setValues] = React.useState({ currentPassword: "", password: "", confirmPassword: "" })
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [done, setDone] = React.useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const result = await changePasswordAction(values)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setDone(true)
  }

  if (done) {
    return (
      <section className="space-y-4 rounded-3xl border border-border/80 bg-white p-7 text-center shadow-2xs">
        <h2 className="text-base font-bold text-ink">Your password has been changed</h2>
        <p className="mx-auto max-w-sm text-[13px] leading-relaxed text-muted-foreground">
          Every device that was signed in — including this one — has been signed out. Sign in again with your new
          password.
        </p>
        <Button size="sm" className="text-xs font-bold" onClick={() => router.push("/sign-in")}>
          Sign in
        </Button>
      </section>
    )
  }

  return (
    <section className="space-y-5 rounded-3xl border border-border/80 bg-white p-6 shadow-2xs sm:p-7">
      <div>
        <h2 className="text-base font-bold text-ink">Change your password</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          Changing it signs out every device, which is what you want if you think someone else has it.
        </p>
      </div>
      {error && <AuthNotice tone="error">{error}</AuthNotice>}

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="sec-current" className="text-[13px] font-semibold text-ink">Current password</label>
          <PasswordField id="sec-current" value={values.currentPassword} onValueChange={(value) => setValues((v) => ({ ...v, currentPassword: value }))} autoComplete="current-password" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="sec-new" className="text-[13px] font-semibold text-ink">New password</label>
            <span className="text-[11px] text-muted-foreground">At least 12 characters</span>
          </div>
          <PasswordField id="sec-new" value={values.password} onValueChange={(value) => setValues((v) => ({ ...v, password: value }))} autoComplete="new-password" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sec-confirm" className="text-[13px] font-semibold text-ink">Confirm new password</label>
          <PasswordField id="sec-confirm" value={values.confirmPassword} onValueChange={(value) => setValues((v) => ({ ...v, confirmPassword: value }))} autoComplete="new-password" />
        </div>
        <Button type="submit" size="sm" className="gap-2 text-xs font-bold" disabled={busy}>
          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          <span>{busy ? "Saving…" : "Change password"}</span>
        </Button>
      </form>
    </section>
  )
}
