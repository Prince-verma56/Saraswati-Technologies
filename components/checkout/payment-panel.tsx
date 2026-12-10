"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Loader2, Lock, ShieldCheck } from "lucide-react"
import { completePaymentAction, placeOrderAction, paymentOptionsAction, type PlacedOrderResult } from "@/app/(site)/checkout/actions"
import { Button } from "@/components/ui/button"
import { PROVIDER_PRESENTATION, type PaymentProviderId } from "@/lib/payments/types"
import { cn } from "@/lib/utils"

/**
 * Choosing how to pay, and paying.
 *
 * ## What this component is not allowed to do
 *
 * It cannot decide what the order costs, which methods are offered, or whether
 * a payment succeeded. The amount comes back from the server when the order is
 * created; the method list comes from the server for the chosen billing
 * country; and "did it work?" is answered by the server asking the provider.
 * This component collects a choice, opens the provider's own interface, and
 * reports that the customer came back.
 *
 * ## Why the gateway scripts load late
 *
 * Razorpay's and PayPal's scripts are fetched only once a customer has picked
 * that method, so a visitor who never reaches checkout is not handed two
 * third-party scripts, and no provider is contacted before there is an order
 * for it to be about.
 */

interface PaymentOption {
  id: string
  available: boolean
  note?: string
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
    paypal?: {
      Buttons: (config: Record<string, unknown>) => { render: (target: HTMLElement) => Promise<void> }
    }
  }
}

/** Loads a script once, and resolves when it is ready. */
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
    if (existing?.dataset.loaded === "true") return resolve()
    const script = existing ?? document.createElement("script")
    script.src = src
    script.async = true
    script.addEventListener("load", () => {
      script.dataset.loaded = "true"
      resolve()
    })
    script.addEventListener("error", () => reject(new Error("The payment provider's script could not be loaded.")))
    if (!existing) document.head.append(script)
  })
}

export function PaymentPanel({
  countryCode,
  total,
  formatTotal,
  buildOrder,
  onBack,
  disabled,
}: {
  countryCode: string
  total: number
  formatTotal: string
  /** Everything the server needs to create the order, gathered by the parent. */
  buildOrder: (provider: PaymentProviderId) => Record<string, unknown>
  onBack: () => void
  disabled?: boolean
}) {
  const [options, setOptions] = React.useState<PaymentOption[] | null>(null)
  const [demoMode, setDemoMode] = React.useState(false)
  const [selected, setSelected] = React.useState<PaymentProviderId | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const paypalTarget = React.useRef<HTMLDivElement | null>(null)
  const router = useRouter()

  // Which methods this billing country may use. Asked of the server, because
  // eligibility is its decision and it will re-check it anyway.
  React.useEffect(() => {
    let cancelled = false
    void paymentOptionsAction(countryCode).then((result) => {
      if (cancelled) return
      setOptions(result.options)
      setDemoMode(result.demoMode)
      const first = result.options.find((option) => option.available)
      setSelected((current) => current ?? ((first?.id as PaymentProviderId) ?? null))
    })
    return () => {
      cancelled = true
    }
  }, [countryCode])

  const settle = React.useCallback(async (placed: PlacedOrderResult, handback?: { providerPaymentId?: string; signature?: string }) => {
    const result = await completePaymentAction({ token: placed.token, ...handback })
    if (!result.ok) {
      setError(result.error)
      setBusy(false)
      return
    }
    // The order page is the single source of truth for what happened; it
    // re-reads the order rather than trusting anything decided here.
    router.push(`/orders/${placed.token}`)
    router.refresh()
  }, [router])

  async function pay() {
    if (!selected || busy) return
    setError(null)
    setBusy(true)

    const created = await placeOrderAction(buildOrder(selected))
    if (!created.ok) {
      setError(created.error)
      setBusy(false)
      return
    }
    if (!created.data) {
      setError("Your order could not be created. Please try again.")
      setBusy(false)
      return
    }
    const placed = created.data

    try {
      if (placed.provider === "demo") {
        await settle(placed)
        return
      }

      if (placed.provider === "razorpay") {
        await loadScript("https://checkout.razorpay.com/v1/checkout.js")
        const config = placed.clientConfig
        const checkout = new window.Razorpay!({
          key: config.keyId,
          order_id: config.orderId,
          amount: placed.amountMinor,
          currency: placed.currency,
          name: "Saraswati Technologies",
          description: `Order ${placed.orderNumber}`,
          handler: (response: { razorpay_payment_id: string; razorpay_signature: string }) => {
            void settle(placed, {
              providerPaymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            })
          },
          modal: {
            ondismiss: () => {
              setBusy(false)
              setError("The payment window was closed before the payment completed. Your order is held and nothing was charged.")
            },
          },
        })
        checkout.open()
        return
      }

      if (placed.provider === "paypal") {
        const config = placed.clientConfig
        await loadScript(
          `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(String(config.clientId))}&currency=${encodeURIComponent(placed.currency)}&intent=capture`
        )
        const target = paypalTarget.current
        if (!target || !window.paypal) throw new Error("PayPal could not be started.")
        target.replaceChildren()
        await window.paypal
          .Buttons({
            // The order already exists at PayPal: this hands over its id
            // rather than letting the browser describe a new one.
            createOrder: () => String(config.paypalOrderId),
            onApprove: () => settle(placed),
            onCancel: () => {
              setBusy(false)
              setError("You cancelled the payment. Your order is held and nothing was charged.")
            },
            onError: () => {
              setBusy(false)
              setError("PayPal could not complete the payment. Your order is held and nothing was charged.")
            },
          })
          .render(target)
      }
    } catch (caught) {
      setBusy(false)
      setError(caught instanceof Error ? caught.message : "The payment could not be started.")
    }
  }

  const available = (options ?? []).filter((option) => option.available)
  const blocked = (options ?? []).filter((option) => !option.available && option.note)

  return (
    <div className="space-y-5">
      {demoMode && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
          <p className="text-xs leading-relaxed text-amber-900">
            <strong className="font-bold">Demo mode.</strong> No payment provider is contacted and no money moves. The
            order and its documents are created and clearly marked as a rehearsal.
          </p>
        </div>
      )}

      <fieldset className="space-y-3" disabled={busy || disabled}>
        <legend className="sr-only">Payment method</legend>

        {options === null ? (
          <p className="flex items-center gap-2 rounded-2xl border border-border/70 bg-surface/50 p-4 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Checking which payment methods are available…
          </p>
        ) : available.length === 0 ? (
          <p className="rounded-2xl border border-destructive/25 bg-destructive/[0.06] p-4 text-xs leading-relaxed text-destructive">
            No online payment method is available for this billing address. Please send your request instead and our team
            will arrange payment with you.
          </p>
        ) : (
          available.map((option) => {
            const presentation = PROVIDER_PRESENTATION[option.id as PaymentProviderId]
            const active = selected === option.id
            return (
              <label
                key={option.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors",
                  active ? "border-primary bg-primary/[0.04]" : "border-border/80 bg-white hover:border-primary/40"
                )}
              >
                <input
                  type="radio"
                  name="payment-method"
                  value={option.id}
                  checked={active}
                  onChange={() => setSelected(option.id as PaymentProviderId)}
                  className="mt-1 size-4 accent-[var(--color-primary)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">{presentation.name}</span>
                    <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {presentation.methods}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    {presentation.description}
                  </span>
                </span>
              </label>
            )
          })
        )}

        {blocked.map((option) => (
          <p key={option.id} className="rounded-xl border border-border/60 bg-surface/40 px-4 py-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-ink">{PROVIDER_PRESENTATION[option.id as PaymentProviderId]?.name}:</strong>{" "}
            {option.note}
          </p>
        ))}
      </fieldset>

      {/* PayPal renders its own button here once that method is used. */}
      <div ref={paypalTarget} className="empty:hidden" />

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-[13px] font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface/40 px-4 py-3 text-[11.5px] text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
        <span>
          Card and bank details are entered on the provider&rsquo;s own secure page. They never reach this website.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <Button type="button" variant="outline" size="sm" className="text-xs font-semibold" onClick={onBack} disabled={busy}>
          Back
        </Button>
        <Button
          type="button"
          size="sm"
          className="gap-1.5 text-xs font-bold"
          onClick={() => void pay()}
          disabled={busy || !selected || available.length === 0 || total <= 0}
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Lock className="size-3.5" aria-hidden />}
          <span>{busy ? "Working…" : `Pay ${formatTotal}`}</span>
        </Button>
      </div>
    </div>
  )
}
