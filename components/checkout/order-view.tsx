"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Download, Loader2, XCircle } from "lucide-react"
import { completePaymentAction } from "@/app/(site)/checkout/actions"
import { Button } from "@/components/ui/button"
import { formatRupees } from "@/lib/pricing/format"
import { cn } from "@/lib/utils"

/**
 * The customer's order.
 *
 * It states what actually happened, in the customer's own terms: paid, not
 * paid, or still being confirmed. A demo order says so on its face — a
 * rehearsal that looked like a real receipt would be worse than no screen at
 * all.
 *
 * Returning from a gateway, the browser asks the server to finish the job.
 * It reports that the customer came back; it never asserts that they paid.
 * The server asks the provider and decides.
 */

interface OrderSummary {
  orderNumber: string
  status: string
  mode: "demo" | "live"
  placedAt: string
  customerName: string
  customerEmail: string
  billingLines: string[]
  subtotalAmount: number
  discountAmount: number
  couponCode: string
  taxableAmount: number
  taxLines: { label: string; ratePercent: number; amount: number }[]
  totalAmount: number
  paymentCurrency: string
  paymentAmountMinor: number
  paymentProvider: string
  paymentReference: string
  paymentStatus: string
}

interface OrderItem {
  title: string
  category: string
  image: string
  durationLabel: string
  userLabel: string
  instances: number
  lineTotal: number
}

const PAID = new Set(["paid", "processing", "provisioning", "completed"])

export function OrderView({
  token,
  order,
  items,
  returningFromGateway,
  cancelled,
}: {
  token: string
  order: OrderSummary
  items: OrderItem[]
  returningFromGateway: boolean
  cancelled: boolean
}) {
  const [settling, setSettling] = React.useState(returningFromGateway && !PAID.has(order.status))
  const [outcome, setOutcome] = React.useState<{ status: string; message?: string } | null>(null)
  const router = useRouter()

  // Finish the payment the customer has just come back from. Runs once; the
  // server is idempotent, so a reload cannot double anything.
  React.useEffect(() => {
    if (!settling) return
    let cancelledEffect = false
    void completePaymentAction({ token }).then((result) => {
      if (cancelledEffect) return
      setSettling(false)
      if (result.ok && result.data) {
        setOutcome(result.data)
        // Re-read the order from the server rather than patching it here.
        // Dropping the ?return=1 also stops a reload re-running the settle.
        if (result.data.status === "paid") {
          router.replace(`/orders/${token}`)
          router.refresh()
        }
      } else if (result.ok) {
        setOutcome({ status: "pending" })
      } else {
        setOutcome({ status: "failed", message: result.error })
      }
    })
    return () => {
      cancelledEffect = true
    }
  }, [settling, token, router])

  const paid = PAID.has(order.status)
  const failed = order.status === "failed"
  const closed = order.status === "cancelled" || order.status === "refunded"

  const tone = paid ? "paid" : closed ? "closed" : failed ? "failed" : "pending"
  const heading = paid
    ? "Payment received"
    : closed
      ? order.status === "refunded"
        ? "This order has been refunded"
        : "This order was cancelled"
      : cancelled
        ? "Payment was cancelled"
        : "Payment is not complete"

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {order.mode === "demo" && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
          <p className="text-xs leading-relaxed text-amber-900">
            <strong className="font-bold">This is a demo order.</strong> It was created by a test run. No payment
            provider was contacted, no money moved, and the invoice is a demo document rather than a tax invoice.
          </p>
        </div>
      )}

      {/* ── Status ───────────────────────────────────────────────────────── */}
      <section
        className={cn(
          "rounded-3xl border bg-white p-8 text-center shadow-card sm:p-10",
          tone === "paid" && "border-emerald-500/25",
          tone === "pending" && "border-amber-500/25",
          (tone === "failed" || tone === "closed") && "border-destructive/25"
        )}
      >
        {settling ? (
          <>
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-surface-soft text-muted-foreground">
              <Loader2 className="size-8 animate-spin" aria-hidden />
            </div>
            <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">Confirming your payment</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              We are checking with the payment provider. This takes a moment — please do not close this page.
            </p>
          </>
        ) : (
          <>
            <div
              className={cn(
                "mx-auto flex size-16 items-center justify-center rounded-full",
                tone === "paid" && "bg-emerald-100 text-emerald-600",
                tone === "pending" && "bg-amber-100 text-amber-600",
                (tone === "failed" || tone === "closed") && "bg-destructive/10 text-destructive"
              )}
            >
              {tone === "paid" ? (
                <CheckCircle2 className="size-9" aria-hidden />
              ) : tone === "pending" ? (
                <Clock className="size-8" aria-hidden />
              ) : (
                <XCircle className="size-8" aria-hidden />
              )}
            </div>
            <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{heading}</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {paid
                ? order.mode === "demo"
                  ? "This simulated payment completed. In a live order your invoice would be attached to the confirmation e-mail."
                  : `Thank you. We have e-mailed your confirmation and invoice to ${order.customerEmail}.`
                : closed
                  ? "Nothing has been charged."
                  : outcome?.message ??
                    "Your order is held and nothing has been charged. You can try the payment again."}
            </p>

            <div className="mt-6 inline-block rounded-2xl border border-border bg-surface px-6 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Order reference
              </p>
              <p className="mt-0.5 font-mono text-base font-bold tracking-wider text-primary">{order.orderNumber}</p>
            </div>

            {paid && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button size="sm" className="gap-2 text-xs font-bold" render={<a href={`/api/orders/${token}/invoice`} />}>
                  <Download className="size-3.5" aria-hidden />
                  <span>Download invoice</span>
                </Button>
                <Button variant="outline" size="sm" className="text-xs font-semibold" render={<Link href="/products" />}>
                  Browse more systems
                </Button>
              </div>
            )}

            {!paid && !closed && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button size="sm" className="gap-2 text-xs font-bold" render={<Link href="/checkout" />}>
                  <span>Try payment again</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {/* ── What was ordered ─────────────────────────────────────────────── */}
      <section className="rounded-3xl border border-border/80 bg-white p-6 shadow-2xs sm:p-8">
        <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {items.length === 1 ? "System" : "Systems"}
        </h2>
        <ul className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li
              key={`${item.title}-${index}`}
              className="flex flex-wrap items-start gap-4 rounded-2xl border border-border/70 bg-surface/40 p-4 sm:flex-nowrap"
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-surface">
                {item.image ? (
                  <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-sm font-bold text-muted-foreground">
                    {item.title.replace(/^SAP\s*/i, "").slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {item.category && (
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-primary">{item.category}</p>
                )}
                <p className="mt-0.5 text-sm font-bold leading-snug text-ink">{item.title}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.durationLabel && <Chip label="Access duration" value={item.durationLabel} />}
                  {item.userLabel && <Chip label="Users" value={item.userLabel} />}
                  <Chip label="Instances" value={String(item.instances)} />
                </div>
              </div>
              <p className="shrink-0 text-sm font-bold text-ink">{formatRupees(item.lineTotal)}</p>
            </li>
          ))}
        </ul>

        {/* ── Money ──────────────────────────────────────────────────────── */}
        <dl className="mt-6 space-y-2 border-t border-border/70 pt-5 text-sm">
          <Row label="Subtotal" value={formatRupees(order.subtotalAmount)} />
          {order.discountAmount > 0 && (
            <Row
              label={order.couponCode ? `Discount (${order.couponCode})` : "Discount"}
              value={`−${formatRupees(order.discountAmount)}`}
              tone="discount"
            />
          )}
          <Row label="Taxable value" value={formatRupees(order.taxableAmount)} />
          {order.taxLines.map((line) => (
            <Row key={line.label} label={`${line.label} @ ${line.ratePercent}%`} value={formatRupees(line.amount)} />
          ))}
          <div className="flex items-baseline justify-between border-t border-border/70 pt-3">
            <dt className="text-sm font-bold text-ink">Total</dt>
            <dd className="text-xl font-extrabold tracking-tight text-ink">{formatRupees(order.totalAmount)}</dd>
          </div>
          {order.paymentCurrency !== "INR" && (
            <p className="pt-1 text-right text-[11px] text-muted-foreground">
              Charged as {order.paymentCurrency}{" "}
              {(order.paymentAmountMinor / 100).toFixed(2)} at the published rate.
            </p>
          )}
        </dl>
      </section>

      {/* ── Billing ──────────────────────────────────────────────────────── */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Panel title="Billed to">
          <p className="font-semibold text-ink">{order.customerName}</p>
          {order.billingLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p className="pt-1">{order.customerEmail}</p>
        </Panel>
        <Panel title="Payment">
          <p>
            <span className="text-muted-foreground">Method</span>{" "}
            <span className="font-semibold text-ink">
              {order.mode === "demo" ? "Simulated" : order.paymentProvider || "—"}
            </span>
          </p>
          <p>
            <span className="text-muted-foreground">Status</span>{" "}
            <span className="font-semibold text-ink">
              {order.paymentStatus === "simulated" ? "Simulated — no money moved" : order.paymentStatus}
            </span>
          </p>
          {order.paymentReference && (
            <p className="break-all">
              <span className="text-muted-foreground">Reference</span>{" "}
              <span className="font-mono text-[11.5px] text-ink">{order.paymentReference}</span>
            </p>
          )}
          <p>
            <span className="text-muted-foreground">Placed</span>{" "}
            <span className="font-semibold text-ink">
              {new Date(order.placedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </span>
          </p>
        </Panel>
      </section>
    </div>
  )
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2 py-1 text-[11px] leading-none">
      <span className="text-muted-foreground">{label}</span>
      <strong className="font-bold text-ink">{value}</strong>
    </span>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "discount" }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold text-ink", tone === "discount" && "text-emerald-600")}>{value}</dd>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/80 bg-white p-5 shadow-2xs">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{title}</h3>
      <div className="mt-2 space-y-0.5 text-xs leading-relaxed text-muted-foreground">{children}</div>
    </div>
  )
}
