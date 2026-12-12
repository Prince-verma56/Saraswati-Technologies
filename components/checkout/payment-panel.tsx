"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowRight, Check, CircleAlert, Clock, Loader2, Lock, ShieldCheck } from "lucide-react"
import {
  completePaymentAction,
  placeOrderAction,
  paymentReadinessAction,
  type PlacedOrderResult,
} from "@/app/(site)/checkout/actions"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  isReady,
  pendingHeadline,
  pendingRequirements,
  READINESS_LABELS,
  type PaymentReadinessReport,
  type ProviderReadiness,
  type ReadinessState,
} from "@/lib/payments/readiness"
import { CUSTOMER_FACING_PROVIDERS, PROVIDER_PRESENTATION, type PaymentProviderId } from "@/lib/payments/types"
import { cn } from "@/lib/utils"
import { track } from "@/lib/analytics/attributes"

/**
 * Choosing how to pay, and paying.
 *
 * ## What this component is not allowed to do
 *
 * It cannot decide what the order costs, which methods are offered, or whether
 * a payment succeeded. The amount comes back from the server when the order is
 * created; the readiness of each gateway comes from the server for the chosen
 * billing country; and "did it work?" is answered by the server asking the
 * provider. This component collects a choice, opens the provider's own
 * interface, and reports that the customer came back.
 *
 * ## Why an unready gateway is shown rather than hidden
 *
 * A customer who sees only one option cannot tell whether the other is missing
 * or merely unavailable to them. Both are shown with their real state, so the
 * page is honest about what exists — and selecting one that cannot take money
 * says exactly what is outstanding instead of failing at the moment of
 * payment. Nothing is charged, and the page says so in those words, because
 * the only thing a person needs to know at that moment is whether they have
 * just paid.
 *
 * The visible state is a courtesy. The refusal is the server's: `placeOrder`
 * asks the same readiness service before it contacts anybody, so there is no
 * state this page could be put into that would start a payment the server
 * considers unready.
 *
 * ## Why the gateway scripts load late
 *
 * Razorpay's and PayPal's scripts are fetched only once a customer has picked
 * that method and it is ready, so a visitor who never reaches checkout is not
 * handed two third-party scripts, and no provider is contacted before there is
 * an order for it to be about.
 */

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

const BADGE_STYLES: Record<ReadinessState, string> = {
  ready: "border-emerald-600/25 bg-emerald-50 text-emerald-800",
  setup_pending: "border-amber-600/25 bg-amber-50 text-amber-800",
  verification_pending: "border-sky-600/25 bg-sky-50 text-sky-800",
  unavailable: "border-border/70 bg-surface text-muted-foreground",
}

const BADGE_ICONS: Record<ReadinessState, React.ComponentType<{ className?: string }>> = {
  ready: Check,
  setup_pending: Clock,
  verification_pending: Clock,
  unavailable: CircleAlert,
}

function StatusBadge({ state }: { state: ReadinessState }) {
  const Icon = BADGE_ICONS[state]
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
        BADGE_STYLES[state]
      )}
    >
      <Icon className="size-2.5" aria-hidden />
      {READINESS_LABELS[state]}
    </span>
  )
}

function ProviderCard({
  provider,
  selected,
  onSelect,
}: {
  provider: ProviderReadiness
  selected: boolean
  onSelect: () => void
}) {
  const presentation = PROVIDER_PRESENTATION[provider.id]
  const ready = isReady(provider)

  return (
    <label
      className={cn(
        "group relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors sm:gap-4",
        selected ? "border-primary bg-primary/[0.04]" : "border-border/80 bg-white hover:border-primary/40",
        !ready && "bg-surface/30"
      )}
    >
      <input
        type="radio"
        name="payment-method"
        value={provider.id}
        checked={selected}
        {...track(`checkout.payment.${provider.id}`, `Select ${presentation.name}`, {
          event: "payment_method_select",
        })}
        onChange={onSelect}
        className="mt-1 size-4 shrink-0 accent-[var(--color-primary)]"
      />

      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className="text-[15px] font-black tracking-tight"
            style={{ color: ready || selected ? presentation.brandColor : undefined }}
          >
            {presentation.name}
          </span>
          <StatusBadge state={provider.state} />
        </span>

        <span className="block text-xs leading-relaxed text-muted-foreground">
          {provider.state === "unavailable" && provider.ineligibleNote
            ? provider.ineligibleNote
            : presentation.description}
        </span>

        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
          <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {presentation.methods}
          </span>
          <span className="text-[10.5px] font-medium text-muted-foreground/80">{presentation.audience}</span>
        </span>
      </span>
    </label>
  )
}

/**
 * What is outstanding, in the customer's view.
 *
 * It names requirements, never values: the labels and explanations come from
 * the readiness service, whose types have nowhere to hold a credential.
 */
function SetupPendingDialog({
  provider,
  onClose,
}: {
  provider: ProviderReadiness | null
  onClose: () => void
}) {
  const open = provider !== null
  const presentation = provider ? PROVIDER_PRESENTATION[provider.id] : null
  // An ineligible provider is not a configuration problem, so its requirements
  // are beside the point: the headline already gives the only reason there is.
  const outstanding = provider && provider.state !== "unavailable" ? pendingRequirements(provider) : []

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" aria-hidden />
            {presentation ? `${presentation.name} is not ready yet` : "Not ready yet"}
          </DialogTitle>
          <DialogDescription className="text-[13px] leading-relaxed">
            {provider && presentation ? pendingHeadline(provider, presentation.name) : null}
          </DialogDescription>
        </DialogHeader>

        {outstanding.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Outstanding</p>
            <ul className="max-h-[45vh] space-y-2.5 overflow-y-auto pr-1">
              {outstanding.map((requirement) => (
                <li key={requirement.id} className="flex gap-2.5 rounded-xl border border-border/70 bg-surface/40 p-3">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-[13px] font-semibold text-ink">{requirement.label}</span>
                    <span className="block text-[11.5px] leading-relaxed text-muted-foreground">
                      {requirement.detail}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="rounded-xl border border-border/60 bg-surface/40 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
          Your order has not been placed and nothing has been charged. You can send your requirements to our team
          instead, and we will arrange payment with you directly.
        </p>

        <DialogFooter>
          <Button type="button" size="sm" className="text-xs font-bold" onClick={onClose}>
            Return to checkout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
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
  // Stored with the country it was asked about, so a report for the previous
  // country is never mistaken for the current one while the next is in flight.
  const [report, setReport] = React.useState<{ country: string; data: PaymentReadinessReport } | null>(null)
  const [selected, setSelected] = React.useState<PaymentProviderId | null>(null)
  const [blocked, setBlocked] = React.useState<ProviderReadiness | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const paypalTarget = React.useRef<HTMLDivElement | null>(null)
  const router = useRouter()

  // Asked of the server, because readiness is its decision and it will
  // re-check it anyway when the order is placed.
  React.useEffect(() => {
    let cancelled = false
    void paymentReadinessAction(countryCode).then((result) => {
      if (cancelled) return
      setReport({ country: countryCode, data: result })
      // Preselect the one that can actually take the money; failing that, the
      // one the buyer is at least eligible for.
      const best =
        result.providers.find((entry) => isReady(entry)) ??
        result.providers.find((entry) => entry.eligible) ??
        result.providers[0]
      setSelected(best?.id ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [countryCode])

  const settle = React.useCallback(
    async (placed: PlacedOrderResult, handback?: { providerPaymentId?: string; signature?: string }) => {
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
    },
    [router]
  )

  const current = report?.country === countryCode ? report.data : null
  const providers = current?.providers ?? []
  const chosen = providers.find((entry) => entry.id === selected) ?? null

  async function pay() {
    if (!selected || !chosen || busy) return

    // Not ready: say what is outstanding and stop here. No order is created
    // and no provider is contacted. The server would refuse this too — this
    // just refuses it sooner, and explains it better.
    if (!isReady(chosen)) {
      setBlocked(chosen)
      return
    }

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
              setError(
                "The payment window was closed before the payment completed. Your order is held and nothing was charged."
              )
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
        return
      }

      // No real gateway came back. Rather than guess, say so and charge nobody.
      setBusy(false)
      setError("No payment provider was available for this order. Nothing has been charged.")
    } catch (caught) {
      setBusy(false)
      setError(caught instanceof Error ? caught.message : "The payment could not be started.")
    }
  }

  const loading = current === null
  const anyReady = providers.some((entry) => isReady(entry))
  const action = chosen && isReady(chosen) ? `Pay ${formatTotal}` : "Continue"

  return (
    <div className="space-y-5">
      {!loading && !anyReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
          <p className="text-xs leading-relaxed text-amber-900">
            <strong className="font-bold">Online payment is not available yet.</strong> Both methods are shown below
            with what is still outstanding. Nothing can be charged until that is complete.
          </p>
        </div>
      )}

      <fieldset className="space-y-3" disabled={busy || disabled}>
        <legend className="sr-only">Payment method</legend>

        {loading ? (
          <p className="flex items-center gap-2 rounded-2xl border border-border/70 bg-surface/50 p-4 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Checking which payment methods are available…
          </p>
        ) : (
          CUSTOMER_FACING_PROVIDERS.map((id) => {
            const provider = providers.find((entry) => entry.id === id)
            if (!provider) return null
            return (
              <ProviderCard
                key={id}
                provider={provider}
                selected={selected === id}
                onSelect={() => setSelected(id)}
              />
            )
          })
        )}
      </fieldset>

      {/* PayPal renders its own button here once that method is used. */}
      <div ref={paypalTarget} className="empty:hidden" />

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-[13px] font-medium text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface/40 px-4 py-3 text-[11.5px] text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
        <span>Card and bank details are entered on the provider&rsquo;s own secure page. They never reach this website.</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <Button type="button" variant="outline" size="sm" className="text-xs font-semibold" onClick={onBack} disabled={busy}>
          Back
        </Button>
        <Button
          type="button"
          size="sm"
          className="gap-1.5 text-xs font-bold"
          {...track("checkout.pay", action, { event: "checkout_start" })}
          onClick={() => void pay()}
          disabled={busy || loading || !selected || total <= 0}
        >
          {busy ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : chosen && isReady(chosen) ? (
            <Lock className="size-3.5" aria-hidden />
          ) : (
            <ArrowRight className="size-3.5" aria-hidden />
          )}
          <span>{busy ? "Working…" : action}</span>
        </Button>
      </div>

      <SetupPendingDialog provider={blocked} onClose={() => setBlocked(null)} />
    </div>
  )
}
