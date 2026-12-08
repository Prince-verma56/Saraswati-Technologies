"use client"

import * as React from "react"
import { BadgePercent, Check, Loader2, Minus, Plus, ShieldCheck, Tag, X } from "lucide-react"
import { useCurrency } from "@/components/providers/currency-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useSubscriptionQuote } from "@/hooks/use-subscription-quote"
import { monthsLabel, publishedTerms, type SubscriptionConfig, type SubscriptionQuote } from "@/lib/pricing/subscription"
import { cn } from "@/lib/utils"

export interface SubscriptionSelection {
  months: number
  users: number
  couponCode: string | null
}

interface SubscriptionConfiguratorProps {
  productSlug: string
  config: SubscriptionConfig
  value: SubscriptionSelection
  onChange: (next: SubscriptionSelection) => void
  taxRatePercent: number | null
  taxInclusive: boolean
  /** Rendered under the breakdown — the add-to-bag or checkout action. */
  footer?: React.ReactNode
  /** `panel` for the product page column, `inline` inside the bag. */
  variant?: "panel" | "inline"
  className?: string
  /** Reports the confirmed server figure, e.g. so a bag line can show it. */
  onQuote?: (quote: SubscriptionQuote | null, confirmed: boolean) => void
}

/**
 * Duration × authorized users, with coupons.
 *
 * Two controls and nothing else: how long, and for how many people. Both are
 * the customer's to choose; everything else — the per-user amount, the term
 * discounts, whether a coupon exists and what it is worth — comes from the
 * administrator's record and is recomputed on the server before any figure
 * reaches a request. The browser's own arithmetic only keeps the display
 * responsive while that round trip happens.
 */
export function SubscriptionConfigurator({
  productSlug,
  config,
  value,
  onChange,
  taxRatePercent,
  taxInclusive,
  footer,
  variant = "panel",
  className,
  onQuote,
}: SubscriptionConfiguratorProps) {
  const { price, basePrice, base, currency } = useCurrency()
  const terms = publishedTerms(config)
  const [couponDraft, setCouponDraft] = React.useState("")

  const { quote, couponError, couponApplied, couponDescription, pending, confirmed } = useSubscriptionQuote({
    productSlug,
    config,
    months: value.months,
    users: value.users,
    couponCode: value.couponCode,
    taxRatePercent,
    taxInclusive,
  })

  React.useEffect(() => {
    onQuote?.(quote, confirmed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote?.total, quote?.months, quote?.users, quote?.couponCode, confirmed])

  // A refused code stays in the box with its reason, and simply earns no
  // discount: the breakdown below is the server's answer without it, so the
  // summary never implies a reduction that would not survive submission.
  const setUsers = (next: number) => {
    const clamped = Math.min(config.maxUsers, Math.max(config.minUsers, Math.round(next)))
    if (clamped !== value.users) onChange({ ...value, users: clamped })
  }

  if (terms.length === 0) return null

  const unpriced = config.unitAmount === null || quote === null
  const compact = variant === "inline"

  return (
    <div className={cn("space-y-5", className)}>
      {/* ── Duration ───────────────────────────────────────────────────── */}
      <fieldset className="space-y-2.5">
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-ink">Subscription length</span>
          <span className="text-[11px] font-normal text-muted-foreground">Longer terms carry a discount</span>
        </legend>
        <div
          role="radiogroup"
          aria-label="Subscription length"
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${Math.min(terms.length, 3)}, minmax(0, 1fr))` }}
        >
          {terms.map((term) => {
            const selected = value.months === term.months
            return (
              <label
                key={term.months}
                className={cn(
                  "relative flex cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-2 py-2.5 text-center transition-[border-color,background-color,box-shadow] duration-300 motion-reduce:transition-none",
                  "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary/25",
                  selected
                    ? "border-primary bg-primary/[0.07] shadow-[0_0_0_1px_var(--primary)]"
                    : "border-border/80 bg-surface hover:border-primary/40 hover:bg-surface-soft"
                )}
              >
                <input
                  type="radio"
                  name={`subscription-term-${productSlug}`}
                  className="sr-only"
                  checked={selected}
                  onChange={() => onChange({ ...value, months: term.months })}
                />
                <span className={cn("text-[13px] font-bold leading-tight", selected ? "text-primary" : "text-ink")}>
                  {term.months} {term.months === 1 ? "Month" : "Months"}
                </span>
                <span
                  className={cn(
                    "text-[10.5px] font-semibold leading-tight",
                    term.discountPercent > 0 ? "text-emerald-600" : "text-muted-foreground"
                  )}
                >
                  {term.discountPercent > 0 ? `Save ${term.discountPercent}%` : "No discount"}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {/* ── Users ──────────────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <label htmlFor={`sub-users-${productSlug}`} className="text-xs font-bold uppercase tracking-wider text-ink">
            {config.unitLabel === "authorized user" ? "Authorized users" : config.unitLabel}
          </label>
          <span className="text-[11px] text-muted-foreground">Named entitlements, not simultaneous logins</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-surface-soft/70 p-1">
            <button
              type="button"
              onClick={() => setUsers(value.users - 1)}
              disabled={value.users <= config.minUsers}
              aria-label="One fewer user"
              className="flex size-8 items-center justify-center rounded-lg border border-border bg-white text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="size-3.5" strokeWidth={2.6} />
            </button>
            <Input
              id={`sub-users-${productSlug}`}
              type="number"
              inputMode="numeric"
              min={config.minUsers}
              max={config.maxUsers}
              value={value.users}
              onChange={(event) => setUsers(Number(event.target.value))}
              onBlur={(event) => setUsers(Number(event.target.value))}
              className="h-8 w-14 border-0 bg-transparent text-center text-[13px] font-bold tabular-nums text-ink shadow-none focus-visible:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => setUsers(value.users + 1)}
              disabled={value.users >= config.maxUsers}
              aria-label="One more user"
              className="flex size-8 items-center justify-center rounded-lg border border-border bg-white text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="size-3.5" strokeWidth={2.6} />
            </button>
          </div>
          {!unpriced && (
            <p className="min-w-0 text-[12px] leading-snug text-muted-foreground">
              <span className="font-semibold text-ink">{price(quote.unitAmount)?.text}</span> per user, per month
            </p>
          )}
        </div>
        {config.maxUsers > config.minUsers && (
          <p className="text-[11px] text-muted-foreground">
            {config.minUsers}–{config.maxUsers} users. For a larger team, ask us for a quotation.
          </p>
        )}
      </div>

      {/* ── Coupon ─────────────────────────────────────────────────────── */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-ink">Coupon code</span>
        {value.couponCode && couponApplied ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-50/70 px-3 py-2.5">
            <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-emerald-800">
              <Check className="size-3.5 shrink-0" strokeWidth={3} />
              <span className="truncate font-mono uppercase tracking-wider">{value.couponCode}</span>
              {couponDescription && <span className="truncate font-normal text-emerald-700">· {couponDescription}</span>}
            </span>
            <button
              type="button"
              onClick={() => {
                setCouponDraft("")
                onChange({ ...value, couponCode: null })
              }}
              className="inline-flex items-center gap-1 rounded-md text-[12px] font-semibold text-emerald-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <X className="size-3" strokeWidth={3} />
              Remove
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const code = couponDraft.trim().toUpperCase()
              if (code) onChange({ ...value, couponCode: code })
            }}
            className="flex gap-2"
          >
            <div className="relative min-w-0 flex-1">
              <Tag aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={couponDraft}
                onChange={(event) => setCouponDraft(event.target.value.toUpperCase())}
                placeholder="Enter a code"
                aria-label="Coupon code"
                aria-invalid={Boolean(couponError)}
                maxLength={40}
                className="h-10 rounded-xl pl-9 font-mono text-[13px] uppercase tracking-wider"
              />
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={couponDraft.trim().length === 0 || pending} className="h-10 shrink-0 whitespace-nowrap px-4 text-xs font-bold">
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : "Apply"}
            </Button>
          </form>
        )}
        {couponError && (
          <p role="alert" className="text-[12px] font-medium text-destructive">
            {couponError}
          </p>
        )}
      </div>

      {/* ── Breakdown ──────────────────────────────────────────────────── */}
      {unpriced ? (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-50/70 p-4 text-[12.5px] leading-relaxed text-amber-900">
          The amount for this subscription is being confirmed. Send us a request and our team will come back with the figure.
        </div>
      ) : (
        <div className={cn("space-y-2 rounded-2xl border border-border/70 bg-surface-soft/60", compact ? "p-3.5" : "p-4")}>
          <Row
            label={`${price(quote.unitAmount)?.text} × ${quote.users} user${quote.users === 1 ? "" : "s"} × ${monthsLabel(quote.months)}`}
            value={price(quote.subtotal)?.text ?? ""}
            muted
          />
          {quote.durationDiscount > 0 && (
            <Row
              label={`${quote.months}-month discount (${quote.durationDiscountPercent}%)`}
              value={`− ${price(quote.durationDiscount)?.text}`}
              tone="positive"
            />
          )}
          {quote.couponDiscount > 0 && quote.couponCode && (
            <Row label={`Coupon ${quote.couponCode}`} value={`− ${price(quote.couponDiscount)?.text}`} tone="positive" />
          )}
          {quote.couponReplacedDuration && (
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
              <BadgePercent aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-primary" />
              Your coupon is worth more than the term discount, so the better of the two was applied. They do not stack.
            </p>
          )}
          {quote.taxAmount !== null && (
            <Row
              label={`${quote.taxInclusive ? "Includes GST" : "Plus GST"} (${quote.taxRatePercent}%)`}
              value={price(quote.taxAmount)?.text ?? ""}
              muted
            />
          )}
          <div className="flex items-baseline justify-between gap-3 border-t border-border/60 pt-2.5">
            <span className="text-[13px] font-bold text-ink">Total</span>
            <span className={cn("font-bold tabular-nums text-ink", compact ? "text-[1.0625rem]" : "text-[1.375rem]")}>
              {price(quote.total)?.text}
            </span>
          </div>
          {currency.code !== base.code && (
            <p className="text-[11px] font-medium text-muted-foreground">Invoiced as {basePrice(quote.total)}</p>
          )}
          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-primary" />
            {confirmed ? "Confirmed on the server." : "Updating…"} Our team reconfirms every figure before anything is invoiced.
          </p>
        </div>
      )}

      {config.note && <p className="text-[11.5px] leading-relaxed text-muted-foreground">{config.note}</p>}

      {footer}
    </div>
  )
}

function Row({ label, value, tone, muted }: { label: string; value: string; tone?: "positive"; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
      <span className={cn("min-w-0", muted ? "text-muted-foreground" : "text-ink")}>{label}</span>
      <span className={cn("shrink-0 font-semibold tabular-nums", tone === "positive" ? "text-emerald-600" : "text-ink")}>{value}</span>
    </div>
  )
}
