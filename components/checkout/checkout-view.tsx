"use client"

import * as React from "react"
import Link from "next/link"
import { quoteCartAction, type CartQuote } from "@/app/(site)/checkout/actions"
import { useCommerce } from "@/components/providers/commerce-provider"
import { useCurrency } from "@/components/providers/currency-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Server,
  AlertCircle,
} from "lucide-react"

export function CheckoutView() {
  const { cart, clearCart, cartCount } = useCommerce()

  /**
   * Authoritative totals. The browser sends only product, configuration and
   * quantity; every amount below comes back from the server's own reading of
   * the pricing table, so a tampered or stale local figure can never be shown
   * or carried into the requisition.
   */
  const [quote, setQuote] = React.useState<CartQuote | null>(null)
  // Display only. Every figure below is the server's, converted for reading.
  const { price, basePrice, base, currency } = useCurrency()
  const quoteKey = JSON.stringify(cart.map((item) => [item.id, item.productSlug, item.variantLabel ?? "", item.quantity]))

  React.useEffect(() => {
    let cancelled = false
    const lines = cart.map((item) => ({ id: item.id, productSlug: item.productSlug, variantLabel: item.variantLabel, quantity: item.quantity }))
    void (lines.length === 0 ? Promise.resolve(null) : quoteCartAction({ lines })).then((result) => {
      if (!cancelled) setQuote(result)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey])

  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1)

  // Step 1: Contact
  const [fullName, setFullName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [company, setCompany] = React.useState("")
  const [gstin, setGstin] = React.useState("")

  // Step 2: Sizing / Deployment
  const [userCount, setUserCount] = React.useState("5-10 Users")
  const [preferredRegion, setPreferredRegion] = React.useState("India (Mumbai / Pune)")
  const [useCase, setUseCase] = React.useState("Development & Sandbox Testing")

  // Step 3: Compliance
  const [agreeGst, setAgreeGst] = React.useState(true)
  const [agreeNcl, setAgreeNcl] = React.useState(true)

  // Step 4: Ref Code
  const [refCode, setRefCode] = React.useState("")

  const handleProceedToStep2 = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName || !email || !phone) {
      alert("Please provide your full name, email, and phone number.")
      return
    }
    setStep(2)
  }

  const handleProceedToStep3 = (e: React.FormEvent) => {
    e.preventDefault()
    setStep(3)
  }

  const handleFinalSubmit = () => {
    if (!agreeGst || !agreeNcl) {
      alert("Please confirm the compliance checkboxes before submitting.")
      return
    }
    const generated = `ST-REQ-${Math.floor(100000 + Math.random() * 900000)}`
    setRefCode(generated)
    clearCart()
    setStep(4)
  }

  // If cart is empty and not on success step
  if (cart.length === 0 && step !== 4) {
    return (
      <div className="p-12 sm:p-16 rounded-3xl bg-white border border-border/80 shadow-2xs text-center space-y-4 max-w-lg mx-auto">
        <div className="size-16 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-muted-foreground">
          <Server className="size-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-ink">No Active Systems to Check Out</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Your system configuration bag is empty. Please select an SAP server environment from the catalogue first.
          </p>
        </div>
        <Button
          size="lg"
          className="text-xs font-bold gap-2 h-11"
          render={<Link href="/products" />}
        >
          <span>Explore Product Catalogue</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    )
  }

  // Step 4: Confirmation Screen
  if (step === 4) {
    return (
      <div className="p-8 sm:p-12 rounded-3xl bg-white border border-emerald-500/30 shadow-card text-center space-y-6 max-w-2xl mx-auto animate-in fade-in duration-300">
        <div className="size-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="size-9" />
        </div>

        <div className="space-y-2">
          <Badge className="bg-emerald-600 text-white text-xs">
            Configuration Request Logged
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Provisioning Request Confirmed!
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
            Thank you, <strong className="text-ink">{fullName}</strong>. Your technical infrastructure requisition has been assigned reference ID:
          </p>
          <div className="p-3 rounded-2xl bg-surface border border-border inline-block px-6">
            <span className="font-mono text-base font-bold text-primary tracking-wider">
              {refCode}
            </span>
          </div>
        </div>

        {/* Requisition Details Box */}
        <div className="p-5 rounded-2xl bg-surface-soft border border-border/70 text-left text-xs space-y-2 max-w-lg mx-auto">
          <div className="flex justify-between py-1 border-b border-border/50">
            <span className="text-muted-foreground">Target Organization:</span>
            <span className="font-bold text-ink">{company || "Private Practice"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-border/50">
            <span className="text-muted-foreground">Dispatch Email:</span>
            <span className="font-semibold text-ink">{email}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-border/50">
            <span className="text-muted-foreground">Sizing Tier:</span>
            <span className="font-semibold text-ink">{userCount} • {preferredRegion}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">SLA Provisioning Target:</span>
            <span className="font-bold text-emerald-600">Within 24–48 Business Hours</span>
          </div>
        </div>

        {/* Prototype Label */}
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 leading-snug max-w-lg mx-auto">
          <strong>UI Prototype Mode:</strong> This demo requisition simulates the end-to-end checkout and scoping workflow. For live enterprise provisioning, our engineering desk can be reached at <LineLink href="tel:+917014621884" className="font-bold">+91-701-462-1884</LineLink>.
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Button
            size="sm"
            className="text-xs font-bold gap-2"
            render={<Link href="/account/orders" />}
          >
            <span>View In Customer Portal</span>
            <ArrowRight className="size-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs font-semibold"
            render={<Link href="/products" />}
          >
            Browse More Systems
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 text-left max-w-4xl mx-auto">
      {/* Header and Stepper */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-4">
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Checkout & Provisioning Scoping
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
              Configure Enterprise Requisition
            </h1>
          </div>
          <Badge variant="outline" className="text-xs">
            {cartCount} System(s) Configured
          </Badge>
        </div>

        {/* Multi-step progress bar */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div
            className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
              step >= 1
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-muted-foreground"
            }`}
          >
            1. Contact Details
          </div>
          <div
            className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
              step >= 2
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-muted-foreground"
            }`}
          >
            2. System Sizing
          </div>
          <div
            className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
              step >= 3
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-muted-foreground"
            }`}
          >
            3. Review & Submit
          </div>
        </div>
      </div>

      {/* Prototype Banner */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-950">
        <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-snug">
          <p className="font-bold">UI Prototype Workflow</p>
          <p className="text-[11px] text-amber-900/90">
            No payment is processed online. This checkout captures your deployment parameters and generates a proforma invoice request for engineering review.
          </p>
        </div>
      </div>

      {/* Step 1: Technical & Organization Contact */}
      {step === 1 && (
        <form
          onSubmit={handleProceedToStep2}
          className="animate-in fade-in slide-in-from-right-2 duration-200 p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-xs space-y-5"
        >
          <div className="border-b border-border/60 pb-3">
            <h3 className="text-base font-bold text-ink">
              Step 1: Organization & Primary Technical Contact
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Credentials and server access details will be provisioned for these coordinates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-ink">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input
                required
                placeholder="e.g. Ajay Lalgarhia"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="text-xs h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-ink">
                Business Email <span className="text-destructive">*</span>
              </label>
              <Input
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-xs h-10 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-ink">
                Phone Number <span className="text-destructive">*</span>
              </label>
              <Input
                type="tel"
                required
                placeholder="+91-XXXXX-XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-xs h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-ink">Company / Entity Name</label>
              <Input
                placeholder="e.g. Sun Metallics & Alloys Ltd."
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="text-xs h-10 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">
              GSTIN (Goods and Services Tax ID) — Optional
            </label>
            <Input
              placeholder="e.g. 27AAAAA0000A1Z5 (For 18% GST Input Credit)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="text-xs h-10 rounded-xl uppercase font-mono"
            />
          </div>

          <div className="pt-3 flex justify-between items-center border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs font-semibold"
              render={<Link href="/cart" />}
            >
              <ArrowLeft className="size-3.5 mr-1" />
              Return to Bag
            </Button>

            <Button type="submit" size="sm" className="text-xs font-bold gap-1.5">
              <span>Next: Sizing Specs</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </form>
      )}

      {/* Step 2: Deployment Specifications */}
      {step === 2 && (
        <form
          onSubmit={handleProceedToStep3}
          className="animate-in fade-in slide-in-from-right-2 duration-200 p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-xs space-y-5"
        >
          <div className="border-b border-border/60 pb-3">
            <h3 className="text-base font-bold text-ink">
              Step 2: Deployment Sizing & Data Center Region
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Configure network routing, concurrency targets, and workload environment.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">
              Concurrent Named SAP Users
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {["1-5 Users", "5-10 Users", "10-25 Users", "25+ Enterprise"].map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setUserCount(tier)}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                    userCount === tier
                      ? "bg-primary text-white border-primary"
                      : "bg-surface hover:bg-surface-soft border-border/80 text-ink"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">
              Preferred Cloud / Hardware Hosting Region
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                "India (Mumbai / Pune)",
                "Asia-Pacific (Singapore)",
                "Europe (Frankfurt / London)",
              ].map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setPreferredRegion(reg)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold text-left transition-all ${
                    preferredRegion === reg
                      ? "bg-primary text-white border-primary"
                      : "bg-surface hover:bg-surface-soft border-border/80 text-ink"
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">
              Primary Use Case / Workload Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                "Development & Sandbox Testing",
                "Client Demonstration & Practice",
                "High-Availability Production Workload",
              ].map((uc) => (
                <button
                  key={uc}
                  type="button"
                  onClick={() => setUseCase(uc)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold text-left transition-all ${
                    useCase === uc
                      ? "bg-primary text-white border-primary"
                      : "bg-surface hover:bg-surface-soft border-border/80 text-ink"
                  }`}
                >
                  {uc}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 flex justify-between items-center border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStep(1)}
              className="text-xs font-semibold"
            >
              <ArrowLeft className="size-3.5 mr-1" />
              Back
            </Button>

            <Button type="submit" size="sm" className="text-xs font-bold gap-1.5">
              <span>Next: Review & Confirm</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </form>
      )}

      {/* Step 3: Review & Terms Confirmation */}
      {step === 3 && (
        <div className="animate-in fade-in slide-in-from-right-2 duration-200 p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-xs space-y-6">
          <div className="border-b border-border/60 pb-3">
            <h3 className="text-base font-bold text-ink">
              Step 3: Review Requisition & Compliance Terms
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Verify your configured systems and confirm compliance terms before dispatching to engineering.
            </p>
          </div>

          {/* Systems Summary Table */}
          <div className="rounded-2xl border border-border/70 overflow-hidden text-xs">
            <div className="bg-surface p-3 font-bold text-ink border-b border-border/70">
              Configured SAP Systems ({cart.length})
            </div>
            <div className="divide-y divide-border/60">
              {cart.map((item) => {
                const line = quote?.lines.find((entry) => entry.id === item.id)
                return (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-bold text-ink block">{item.productTitle}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {item.deploymentLabel}
                        {item.variantLabel ? ` • ${item.variantLabel}` : ""} • {item.quantity} instance{item.quantity === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-xs font-bold tabular-nums text-ink">
                        {!quote ? "…" : line?.lineTotal === null || line === undefined ? "On quote" : price(line.lineTotal)?.text}
                      </span>
                      <Badge variant="outline" className="mt-1 text-[10px]">
                        24–48h Handover
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="flex items-center justify-between border-t border-border/70 bg-surface p-3.5">
              <span className="font-bold text-ink">
                Listed total
                <span className="ml-1.5 font-normal text-[11px] text-muted-foreground">confirmed on the server</span>
              </span>
              <span className="font-bold tabular-nums text-ink">
                {!quote ? "…" : quote.total > 0 ? price(quote.total)?.text : "On quote"}
              </span>
            </div>
            {/* The transaction currency is always the base one. A converted
                total is a reading aid, never what is charged. */}
            {quote && quote.total > 0 && currency.code !== base.code && (
              <p className="flex items-center justify-between border-t border-border/70 bg-surface-soft/70 p-3 text-[11.5px] text-muted-foreground">
                <span>Invoiced in {base.name.toLowerCase()}s</span>
                <span className="font-semibold tabular-nums text-ink">{basePrice(quote.total)}</span>
              </p>
            )}
            {quote && quote.quoteCount > 0 && (
              <p className="border-t border-border/70 bg-surface-soft/70 p-3 text-[11px] text-muted-foreground">
                {quote.quoteCount} system{quote.quoteCount === 1 ? " has" : "s have"} no published price. The team will quote {quote.quoteCount === 1 ? "it" : "them"} with your requisition.
              </p>
            )}
          </div>

          {/* Organization & Sizing Recap */}
          <div className="p-4 rounded-2xl bg-surface-soft border border-border/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block text-[11px]">Contact & Organization:</span>
              <p className="font-bold text-ink">{fullName} ({company || "Private Practice"})</p>
              <p className="text-muted-foreground">{email} • {phone}</p>
              {gstin && <p className="font-mono text-muted-foreground">GSTIN: {gstin}</p>}
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Sizing & Location:</span>
              <p className="font-bold text-ink">{userCount} Concurrency</p>
              <p className="text-muted-foreground">{preferredRegion}</p>
              <p className="text-muted-foreground">{useCase}</p>
            </div>
          </div>

          {/* Compliance Checkboxes */}
          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-2.5">
              <Checkbox
                id="check-gst"
                checked={agreeGst}
                onCheckedChange={(c) => setAgreeGst(Boolean(c))}
                className="mt-0.5"
              />
              <label htmlFor="check-gst" className="text-xs text-muted-foreground leading-snug cursor-pointer">
                <strong className="text-ink">Commercial terms:</strong> I understand that the amounts above are Saraswati Technologies&rsquo; listed prices, that any applicable tax is shown on the official invoice, and that the team confirms the final figure before anything is charged.
              </label>
            </div>

            <div className="flex items-start gap-2.5">
              <Checkbox
                id="check-ncl"
                checked={agreeNcl}
                onCheckedChange={(c) => setAgreeNcl(Boolean(c))}
                className="mt-0.5"
              />
              <label htmlFor="check-ncl" className="text-xs text-muted-foreground leading-snug cursor-pointer">
                <strong className="text-ink">SAP NCL Licensing & Scope Terms:</strong> I acknowledge that charges cover dedicated server hosting and technical Basis support. Saraswati Technologies does not provide functional IMG consulting, end-user training, or software distribution.
              </label>
            </div>
          </div>

          <div className="pt-3 flex justify-between items-center border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStep(2)}
              className="text-xs font-semibold"
            >
              <ArrowLeft className="size-3.5 mr-1" />
              Back
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleFinalSubmit}
              disabled={!agreeGst || !agreeNcl}
              className="text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <CheckCircle2 className="size-3.5" />
              <span>Submit Requisition Request</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
