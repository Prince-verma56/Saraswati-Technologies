"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, CreditCard, Loader2, Send, Server } from "lucide-react"
import { useRouter } from "next/navigation"
import { placeOrderAction, quoteCartAction, submitRequisitionAction, type CartQuote } from "@/app/(site)/checkout/actions"
import { PaymentPanel } from "@/components/checkout/payment-panel"
import { SearchableSelect } from "@/components/checkout/searchable-select"
import { useCommerce } from "@/components/providers/commerce-provider"
import { useCurrency } from "@/components/providers/currency-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { COUNTRIES, DEFAULT_COUNTRY_CODE, hasSubdivisions, subdivisionsFor } from "@/data/geography/countries"
import type { FieldErrors } from "@/lib/admin/action-result"
import { cn } from "@/lib/utils"
import { track } from "@/lib/analytics/attributes"

/**
 * Two steps. The form used to put a sizing questionnaire — user count, hosting
 * region, intended use — between the contact details and the review, which
 * asked a first-time visitor to specify deployment infrastructure before the
 * team had spoken to them. Those questions now belong to the conversation that
 * follows the request.
 */
type Step = 1 | 2 | 3

/**
 * The third step appears only when the bag can actually be bought.
 *
 * A bag containing anything the business has not published a price for cannot
 * be paid for — there is no figure to charge — so that bag keeps the two-step
 * quotation flow instead of being shown a payment screen it would fail at.
 */
const REQUEST_STEPS: { number: Step; label: string }[] = [
  { number: 1, label: "Your details" },
  { number: 2, label: "Review & send" },
]

const PURCHASE_STEPS: { number: Step; label: string }[] = [
  { number: 1, label: "Your details" },
  { number: 2, label: "Review" },
  { number: 3, label: "Payment" },
]

/**
 * The SAP environment request.
 *
 * It is a quotation request, not a purchase, and the wording says so
 * throughout: the team replies with options and a price. Every amount shown
 * comes back from the server's own reading of the pricing table, so a stale or
 * tampered figure in the browser can never reach the summary or the request.
 *
 * The confirmation screen appears only after the request has been stored and
 * the server has returned its reference.
 */
export function CheckoutView() {
  const { cart, clearCart, cartCount } = useCommerce()
  const { price, basePrice, base, currency } = useCurrency()

  const [quote, setQuote] = React.useState<CartQuote | null>(null)
  const quoteKey = JSON.stringify(cart.map((item) => [item.id, item.productSlug, item.variantLabel ?? "", item.quantity]))

  React.useEffect(() => {
    let cancelled = false
    const lines = cart.map((item) => ({
      id: item.id,
      productSlug: item.productSlug,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      ...(item.config ? { config: { months: item.config.months, users: item.config.users } } : {}),
    }))
    void (lines.length === 0 ? Promise.resolve(null) : quoteCartAction({ lines })).then((result) => {
      if (!cancelled) setQuote(result)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey])

  const router = useRouter()
  const [step, setStep] = React.useState<Step>(1)
  const [errors, setErrors] = React.useState<FieldErrors>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)
  const [reference, setReference] = React.useState<string | null>(null)

  // Step 1 — who they are and where
  const [fullName, setFullName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [company, setCompany] = React.useState("")
  const [gstin, setGstin] = React.useState("")
  const [addressLine, setAddressLine] = React.useState("")
  const [city, setCity] = React.useState("")
  const [postalCode, setPostalCode] = React.useState("")
  const [countryCode, setCountryCode] = React.useState(DEFAULT_COUNTRY_CODE)
  const [stateCode, setStateCode] = React.useState("")
  const [stateText, setStateText] = React.useState("")

  /**
   * Whether this bag can be paid for now. Decided by the server's quote, never
   * by anything the browser worked out for itself.
   */
  const payable = quote !== null && quote.everyLinePriced && quote.total > 0

  /**
   * A fully priced bag that costs nothing: the internal demo article.
   *
   * It is a real order — confirmed, documented, e-mailed — and no gateway is
   * ever told about it, because neither will accept a zero amount. It is kept
   * distinct from an unpriced bag, which is a quotation request and a
   * different thing entirely.
   */
  const freeDemoOrder =
    quote !== null && quote.everyLinePriced && quote.total === 0 && quote.demoSlugs.length > 0

  const countryOptions = React.useMemo(() => COUNTRIES.map((entry) => ({ value: entry.code, label: entry.name })), [])
  const regions = subdivisionsFor(countryCode)
  const regionOptions = React.useMemo(() => regions.map((entry) => ({ value: entry.code, label: entry.name })), [regions])
  const listedRegions = hasSubdivisions(countryCode)
  const countryName = COUNTRIES.find((entry) => entry.code === countryCode)?.name ?? ""
  const stateName = listedRegions ? regions.find((entry) => entry.code === stateCode)?.name ?? "" : stateText.trim()

  /** Changing the country invalidates the region: the old one is cleared. */
  const changeCountry = (next: string) => {
    setCountryCode(next)
    setStateCode("")
    setStateText("")
    setErrors((previous) => ({ ...previous, state: [] }))
  }

  const clearError = (field: string) => setErrors((previous) => ({ ...previous, [field]: [] }))
  const errorFor = (field: string) => errors[field]?.[0]

  function validateDetails(): boolean {
    const next: FieldErrors = {}
    if (fullName.trim().length < 2) next.fullName = ["Please enter your name."]
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) next.email = ["Please enter a valid e-mail address."]
    if (phone.trim() !== "" && !/^\+?[\d\s()-]{7,}$/.test(phone.trim())) next.phone = ["Please enter a valid phone number."]
    if (!countryCode) next.country = ["Please choose your country."]
    if (listedRegions ? !stateCode : stateText.trim() === "") {
      next.state = [listedRegions ? "Please choose your state or region." : "Please enter your state, province or region."]
    }
    // A billing address is needed to raise an invoice, so it is required for a
    // purchase and optional for a quotation request.
    if (payable) {
      if (addressLine.trim().length < 4) next.addressLine = ["Please enter your billing address."]
      if (city.trim() === "") next.city = ["Please enter your city."]
      if (postalCode.trim().length < 3) next.postalCode = ["Please enter your postal code."]
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  /**
   * Completes a zero-cost demo order.
   *
   * It goes through the same server action as a paid order, which decides for
   * itself that there is nothing to charge. No provider is named here, and
   * none is contacted there.
   */
  async function completeFreeOrder() {
    setFormError(null)
    setSending(true)
    const result = await placeOrderAction({
      fullName,
      email,
      phone,
      company,
      gstin,
      addressLine,
      city,
      postalCode,
      countryCode,
      country: countryName,
      stateCode: listedRegions ? stateCode : "",
      state: stateName,
      provider: "razorpay",
      lines: cart.map((item) => ({
        productSlug: item.productSlug,
        productTitle: item.productTitle,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        ...(item.config ? { config: item.config } : {}),
        ...(item.subscription ? { subscription: item.subscription } : {}),
      })),
    })
    setSending(false)

    if (!result.ok) {
      setFormError(result.error)
      setErrors(result.fieldErrors ?? {})
      return
    }
    if (!result.data?.token) {
      setFormError("Your order could not be completed. Please try again.")
      return
    }
    clearCart()
    router.push(`/orders/${result.data.token}`)
  }

  async function send() {
    setFormError(null)
    setSending(true)
    const result = await submitRequisitionAction({
      fullName,
      email,
      phone,
      company,
      gstin,
      countryCode,
      country: countryName,
      stateCode: listedRegions ? stateCode : "",
      state: stateName,
      lines: cart.map((item) => ({
        productSlug: item.productSlug,
        productTitle: item.productTitle,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        ...(item.config ? { config: item.config } : {}),
        ...(item.subscription ? { subscription: item.subscription } : {}),
      })),
    })
    setSending(false)

    // A reference is only shown when the server actually stored the request.
    if (!result.ok) {
      setFormError(result.error)
      setErrors(result.fieldErrors ?? {})
      return
    }
    if (!result.data?.reference) {
      setFormError("We could not save your request. Please try again, or call us on +91-701-462-1884.")
      return
    }
    setReference(result.data.reference)
    clearCart()
  }

  // ── Confirmation ─────────────────────────────────────────────────────────
  if (reference) {
    return (
      <div className="mx-auto max-w-xl space-y-6 rounded-3xl border border-emerald-500/25 bg-white p-8 text-center shadow-card sm:p-12">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="size-9" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Your request has been received</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Thank you for choosing Saraswati Technologies. Our team will review your requirements and contact you shortly.
          </p>
        </div>

        <div className="inline-block rounded-2xl border border-border bg-surface px-6 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Your reference</p>
          <p className="mt-0.5 font-mono text-base font-bold tracking-wider text-primary">{reference}</p>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          We have sent your request to our team. Please quote this reference if you contact us about it.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button size="sm" className="gap-2 text-xs font-bold" render={<Link href="/products" />}>
            <span>Browse more systems</span>
            <ArrowRight className="size-3.5" />
          </Button>
          <Button variant="outline" size="sm" className="text-xs font-semibold" render={<Link href="/" />}>
            Back to home
          </Button>
        </div>
      </div>
    )
  }

  // ── Empty bag ────────────────────────────────────────────────────────────
  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-border/80 bg-white p-12 text-center shadow-2xs sm:p-16">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-surface-soft text-muted-foreground">
          <Server className="size-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-ink">Nothing to request yet</h3>
          <p className="mx-auto max-w-sm text-xs text-muted-foreground">
            Choose the SAP environment you are interested in from the catalogue, then come back here.
          </p>
        </div>
        <Button size="lg" className="h-11 gap-2 text-xs font-bold" render={<Link href="/products" />}>
          <span>Explore the catalogue</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-7 text-left">
      {/* Heading */}
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {payable ? "Complete your order" : "Request your SAP environment"}
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          {payable
            ? "Confirm your billing details and choose how to pay. Your environment is prepared once the payment is confirmed."
            : "Tell us a little about your requirements. Our team will review your request and help you choose the right SAP environment."}
        </p>
      </div>

      <Stepper
        current={step}
        steps={payable ? PURCHASE_STEPS : REQUEST_STEPS}
        onJump={(target) => target < step && setStep(target)}
      />

      {/* What happens next */}
      <div className="rounded-2xl border border-border/70 bg-surface-soft/70 p-4">
        <p className="text-[13px] font-bold text-ink">What happens next?</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {payable
            ? "Your order is created when you pay. We e-mail your confirmation and invoice straight away, and our team begins preparing your environment and sends the access details."
            : "Once you submit your request, our team will review your requirements and contact you with the appropriate SAP hosting options and quotation. No online payment is required at this stage."}
        </p>
      </div>

      {formError && (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-[13px] font-medium text-destructive">
          {formError}
        </p>
      )}

      {/* ── Step 1 ──────────────────────────────────────────────────────── */}
      {step === 1 && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (validateDetails()) setStep(2)
          }}
          noValidate
          className="animate-in fade-in slide-in-from-right-2 space-y-5 rounded-3xl border border-border/80 bg-white p-6 shadow-xs duration-200 sm:p-8"
        >
          <SectionHeading icon={Building2} title="Your details" description="So we know who to get back to." />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={errorFor("fullName")} id="req-name">
              <Input
                id="req-name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value)
                  clearError("fullName")
                }}
                placeholder="Your name"
                className="h-11 rounded-xl text-sm"
              />
            </Field>
            <Field label="Company" error={errorFor("company")} id="req-company" hint="Optional">
              <Input
                id="req-company"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                placeholder="Your organisation"
                className="h-11 rounded-xl text-sm"
              />
            </Field>
            <Field label="Business e-mail" required error={errorFor("email")} id="req-email">
              <Input
                id="req-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  clearError("email")
                }}
                placeholder="name@company.com"
                className="h-11 rounded-xl text-sm"
              />
            </Field>
            <Field label="Phone number" error={errorFor("phone")} id="req-phone" hint="Optional">
              <Input
                id="req-phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value)
                  clearError("phone")
                }}
                placeholder="+91 XXXXX XXXXX"
                className="h-11 rounded-xl text-sm"
              />
            </Field>

            {payable && (
              <>
                <Field
                  label="Billing address"
                  required
                  error={errorFor("addressLine")}
                  id="req-address"
                  className="sm:col-span-2"
                >
                  <Input
                    id="req-address"
                    value={addressLine}
                    onChange={(event) => {
                      setAddressLine(event.target.value)
                      clearError("addressLine")
                    }}
                    placeholder="Street address"
                    className="h-11 rounded-xl text-sm"
                  />
                </Field>
                <Field label="City" required error={errorFor("city")} id="req-city">
                  <Input
                    id="req-city"
                    value={city}
                    onChange={(event) => {
                      setCity(event.target.value)
                      clearError("city")
                    }}
                    placeholder="City"
                    className="h-11 rounded-xl text-sm"
                  />
                </Field>
                <Field label="Postal code" required error={errorFor("postalCode")} id="req-postal">
                  <Input
                    id="req-postal"
                    value={postalCode}
                    onChange={(event) => {
                      setPostalCode(event.target.value)
                      clearError("postalCode")
                    }}
                    placeholder="302001"
                    className="h-11 rounded-xl text-sm"
                  />
                </Field>
              </>
            )}

            <SearchableSelect
              id="req-country"
              label="Country"
              required
              value={countryCode}
              options={countryOptions}
              onChange={changeCountry}
              placeholder="Choose your country"
              searchPlaceholder="Search countries"
              error={errorFor("country")}
            />

            {listedRegions ? (
              <SearchableSelect
                id="req-state"
                label="State / province / region"
                required
                value={stateCode}
                options={regionOptions}
                onChange={(value) => {
                  setStateCode(value)
                  clearError("state")
                }}
                placeholder={`Choose a region in ${countryName}`}
                searchPlaceholder="Search regions"
                error={errorFor("state")}
              />
            ) : (
              <Field label="State / province / region" required error={errorFor("state")} id="req-state-text">
                <Input
                  id="req-state-text"
                  value={stateText}
                  onChange={(event) => {
                    setStateText(event.target.value)
                    clearError("state")
                  }}
                  placeholder="Enter your state, province or region"
                  className="h-11 rounded-xl text-sm"
                />
              </Field>
            )}

            <Field label="GSTIN" error={errorFor("gstin")} id="req-gstin" hint="Optional — for GST input credit" className="sm:col-span-2">
              <Input
                id="req-gstin"
                value={gstin}
                onChange={(event) => setGstin(event.target.value.toUpperCase())}
                placeholder="27AAAAA0000A1Z5"
                maxLength={15}
                className="h-11 rounded-xl font-mono text-sm uppercase"
              />
            </Field>
          </div>

          <div className="flex items-center justify-between border-t border-border/60 pt-4">
            <Button type="button" variant="outline" size="sm" className="text-xs font-semibold" render={<Link href="/cart" />}>
              <ArrowLeft className="mr-1 size-3.5" />
              Back to bag
            </Button>
            <Button type="submit" size="sm" className="gap-1.5 whitespace-nowrap text-xs font-bold">
              <span>{payable ? "Review your order" : "Review your request"}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </form>
      )}

      {/* ── Step 2 — review ──────────────────────────────────────────── */}
      {step === 2 && (
        <div className="animate-in fade-in slide-in-from-right-2 space-y-6 rounded-3xl border border-border/80 bg-white p-6 shadow-xs duration-200 sm:p-8">
          <SectionHeading
            icon={Check}
            title={payable ? "Review your order" : "Review your requirements"}
            description={
              payable
                ? "Please check these details before you pay. The amounts are confirmed on our server."
                : "Please review your information before sending your request."
            }
          />

          <SummaryCard title="Your details" onEdit={() => setStep(1)}>
            <SummaryRow label="Name" value={fullName} />
            <SummaryRow label="Company" value={company || "—"} />
            <SummaryRow label="E-mail" value={email} />
            <SummaryRow label="Phone" value={phone || "—"} />
            <SummaryRow label="Country" value={countryName} />
            <SummaryRow label="State / region" value={stateName} />
            {gstin && <SummaryRow label="GSTIN" value={gstin} mono />}
          </SummaryCard>

          {/* Systems and the listed total, priced by the server */}
          <div className="overflow-hidden rounded-2xl border border-border/70 text-xs">
            <div className="flex items-center justify-between border-b border-border/70 bg-surface p-3">
              <span className="font-bold text-ink">{payable ? "Your order" : "Systems requested"}</span>
              <span className="text-[11px] text-muted-foreground">{cartCount} item(s)</span>
            </div>
            <div className="divide-y divide-border/60">
              {cart.map((item) => {
                const line = quote?.lines.find((entry) => entry.id === item.id)
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <span className="block font-bold text-ink">{item.productTitle}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {item.deploymentLabel}
                        {item.config
                          ? ` • ${item.config.monthsLabel} • ${item.config.usersLabel}`
                          : item.variantLabel
                            ? ` • ${item.variantLabel}`
                            : ""}{" "}
                        • {item.quantity} instance{item.quantity === 1 ? "" : "s"}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-ink">
                      {!quote ? "…" : line?.lineTotal === null || line === undefined ? "On quote" : price(line.lineTotal)?.text}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="flex items-center justify-between border-t border-border/70 bg-surface p-3.5">
              <span className="font-bold text-ink">
                Listed total
                <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">confirmed on the server</span>
              </span>
              <span className="font-bold tabular-nums text-ink">
                {!quote ? "…" : quote.total > 0 ? price(quote.total)?.text : "On quote"}
              </span>
            </div>
            {quote && quote.total > 0 && currency.code !== base.code && (
              <p className="flex items-center justify-between border-t border-border/70 bg-surface-soft/70 p-3 text-[11.5px] text-muted-foreground">
                <span>Invoiced in {base.name.toLowerCase()}s</span>
                <span className="font-semibold tabular-nums text-ink">{basePrice(quote.total)}</span>
              </p>
            )}
            {quote && quote.quoteCount > 0 && (
              <p className="border-t border-border/70 bg-surface-soft/70 p-3 text-[11px] text-muted-foreground">
                {quote.quoteCount} system{quote.quoteCount === 1 ? " has" : "s have"} no published price. Our team will quote{" "}
                {quote.quoteCount === 1 ? "it" : "them"} with your request.
              </p>
            )}
          </div>

          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            {payable
              ? "These figures come from our own price list, read on the server. Applicable tax is shown on your invoice."
              : "These are our listed prices. Our team confirms the final figure, including any applicable tax, before anything is charged."}
          </p>

          <div className="flex items-center justify-between border-t border-border/60 pt-4">
            <Button type="button" variant="outline" size="sm" className="text-xs font-semibold" onClick={() => setStep(1)} disabled={sending}>
              <ArrowLeft className="mr-1 size-3.5" />
              Back
            </Button>
            {payable ? (
              <Button
                type="button"
                size="sm"
                className="gap-1.5 text-xs font-bold"
                {...track("checkout.continue-to-payment", "Continue to payment", { event: "checkout_start" })}
                onClick={() => setStep(3)}
              >
                <CreditCard className="size-3.5" />
                <span>Continue to payment</span>
              </Button>
            ) : freeDemoOrder ? (
              <Button
                type="button"
                size="sm"
                className="gap-1.5 text-xs font-bold"
                onClick={() => void completeFreeOrder()}
                disabled={sending}
              >
                {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                <span>{sending ? "Completing…" : "Complete order"}</span>
              </Button>
            ) : (
              <Button type="button" size="sm" className="gap-1.5 text-xs font-bold" onClick={() => void send()} disabled={sending}>
                {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                <span>{sending ? "Sending…" : "Send my request"}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* ── Step 3 — payment ─────────────────────────────────────────── */}
      {step === 3 && payable && (
        <div className="animate-in fade-in slide-in-from-right-2 grid gap-6 duration-200 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="space-y-5 rounded-3xl border border-border/80 bg-white p-6 shadow-xs sm:p-8">
            <SectionHeading
              icon={CreditCard}
              title="Payment"
              description="Choose how you would like to pay. You will be taken to the provider's own secure page."
            />
            <PaymentPanel
              countryCode={countryCode}
              total={quote?.total ?? 0}
              formatTotal={price(quote?.total ?? 0)?.text ?? ""}
              onBack={() => setStep(2)}
              buildOrder={(provider) => ({
                fullName,
                email,
                phone,
                company,
                gstin,
                addressLine,
                city,
                postalCode,
                countryCode,
                country: countryName,
                stateCode: listedRegions ? stateCode : "",
                state: stateName,
                provider,
                lines: cart.map((item) => ({
                  productSlug: item.productSlug,
                  variantLabel: item.variantLabel,
                  quantity: item.quantity,
                  ...(item.config ? { config: { months: item.config.months, users: item.config.users } } : {}),
                  ...(item.subscription ? { subscription: item.subscription } : {}),
                })),
              })}
            />
          </div>

          {/* The summary sits beside the payment on a wide screen and above it
              on a narrow one, so the amount is always in view when paying. */}
          <aside className="order-first space-y-3 rounded-3xl border border-border/80 bg-surface/50 p-5 lg:order-last lg:sticky lg:top-24">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Order summary</h3>
            <ul className="space-y-2.5 text-xs">
              {cart.map((item) => {
                const line = quote?.lines.find((entry) => entry.id === item.id)
                return (
                  <li key={item.id} className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug text-ink">{item.productTitle}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {item.config ? `${item.config.monthsLabel} · ${item.config.usersLabel} · ` : ""}
                        {item.quantity} instance{item.quantity === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">
                      {line?.lineTotal != null ? price(line.lineTotal)?.text : "—"}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div className="flex items-baseline justify-between border-t border-border/70 pt-3">
              <span className="text-xs font-bold text-ink">Total</span>
              <span className="text-lg font-extrabold tracking-tight tabular-nums text-ink">
                {price(quote?.total ?? 0)?.text}
              </span>
            </div>
            {currency.code !== base.code && quote && quote.total > 0 && (
              <p className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Invoiced in {base.name.toLowerCase()}s</span>
                <span className="font-semibold tabular-nums text-ink">{basePrice(quote.total)}</span>
              </p>
            )}
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              The final amount is recalculated on our server from the published price list before anything is charged.
            </p>
          </aside>
        </div>
      )}
    </div>
  )
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

function Stepper({
  current,
  steps,
  onJump,
}: {
  current: Step
  steps: { number: Step; label: string }[]
  onJump: (step: Step) => void
}) {
  return (
    <ol className={cn("grid gap-2", steps.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {steps.map((entry) => {
        const done = entry.number < current
        const active = entry.number === current
        return (
          <li key={entry.number}>
            <button
              type="button"
              onClick={() => onJump(entry.number)}
              disabled={!done}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors",
                active && "border-primary bg-primary text-white",
                done && "border-primary/30 bg-primary/[0.06] text-ink hover:border-primary/50",
                !active && !done && "border-border bg-surface text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                  active ? "bg-white/20 text-white" : done ? "bg-primary text-white" : "bg-[#dfe5ef] text-[#6a7590]"
                )}
              >
                {done ? <Check aria-hidden="true" className="size-3" /> : entry.number}
              </span>
              <span className="min-w-0 truncate text-[12.5px] font-bold">{entry.label}</span>
              {done && <span className="sr-only">(completed — go back to edit)</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function SectionHeading({ icon: Icon, title, description }: { icon: typeof Server; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-border/60 pb-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#edf3ff] text-primary">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div>
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-destructive">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {children}
      {error ? (
        <p className="text-[12.5px] font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-[12.5px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function SummaryCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border/70">
      <header className="flex items-center justify-between gap-3 border-b border-border/70 bg-surface px-4 py-2.5">
        <h3 className="text-[13px] font-bold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="rounded text-[12px] font-semibold text-primary transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Edit<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      </header>
      <dl className="divide-y divide-border/50">{children}</dl>
    </section>
  )
}

function SummaryRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,38%)_1fr] gap-3 px-4 py-2.5 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words font-semibold text-ink", mono && "font-mono")}>{value}</dd>
    </div>
  )
}
