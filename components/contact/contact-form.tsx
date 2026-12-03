"use client"

import * as React from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Send, CheckCircle2, RotateCcw, AlertCircle, Loader2 } from "lucide-react"
import { submitEnquiryAction } from "@/app/(site)/contact/actions"
import { publicEnquirySchema } from "@/lib/admin/validation/enquiry"
import { useSiteSettings } from "@/components/site/site-settings-provider"
import { phoneHref } from "@/lib/content/contact-links"

type FieldName = "fullName" | "email" | "phone" | "company" | "interest" | "message"

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-[11px] font-medium text-destructive">
      {message}
    </p>
  )
}

/**
 * Public enquiry form. Submissions are validated here for instant feedback and
 * again on the server, then stored as enquiries in the admin panel.
 */
export function ContactForm() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const settings = useSiteSettings()
  const initialProduct = searchParams.get("product") || ""
  const initialService = searchParams.get("service") || ""

  const [values, setValues] = React.useState<Record<FieldName, string>>({
    fullName: "",
    email: "",
    phone: "",
    company: "",
    interest: initialProduct ? `Product: ${initialProduct}` : initialService ? `Service: ${initialService}` : "General Inquiry",
    message: "",
  })
  const [website, setWebsite] = React.useState("")
  const [errors, setErrors] = React.useState<Partial<Record<FieldName, string>>>({})
  const [errorMsg, setErrorMsg] = React.useState("")
  const [reference, setReference] = React.useState<string | null | undefined>(undefined)
  const [pending, startTransition] = React.useTransition()

  const set = (name: FieldName) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((current) => ({ ...current, [name]: event.target.value }))

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const input = { ...values, sourcePage: pathname ?? "/contact", website }
    const parsed = publicEnquirySchema.safeParse(input)
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as FieldName
        next[key] ??= issue.message
      }
      setErrors(next)
      setErrorMsg("Please check the highlighted fields.")
      return
    }
    setErrors({})
    setErrorMsg("")
    startTransition(async () => {
      const result = await submitEnquiryAction(input)
      if (result.ok) {
        setReference(result.data?.reference ?? null)
        return
      }
      const fieldErrors: Partial<Record<FieldName, string>> = {}
      for (const [key, messages] of Object.entries(result.fieldErrors ?? {})) fieldErrors[key as FieldName] = messages[0]
      setErrors(fieldErrors)
      setErrorMsg(result.error)
    })
  }

  const handleReset = () => {
    setReference(undefined)
    setValues((current) => ({ ...current, fullName: "", email: "", phone: "", company: "", message: "" }))
  }

  if (reference !== undefined) {
    return (
      <div role="status" className="p-8 sm:p-10 rounded-3xl bg-white border border-emerald-500/30 shadow-card text-center space-y-5 animate-in fade-in duration-300">
        <div className="size-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="size-8" />
        </div>

        <div className="space-y-1.5">
          <Badge className="bg-emerald-600 text-white text-xs">Inquiry Registered</Badge>
          <h3 className="text-xl font-bold text-ink tracking-tight">Thank You, {values.fullName}!</h3>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">
            Your SAP infrastructure inquiry has been received. Our technical team will review your requirements and contact you shortly.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border/70 text-left text-xs space-y-1 max-w-sm mx-auto">
          {reference && (
            <p className="text-muted-foreground">
              <strong className="text-ink">Reference:</strong> <span className="font-mono">{reference}</span>
            </p>
          )}
          <p className="text-muted-foreground">
            <strong className="text-ink">Reference Topic:</strong> {values.interest}
          </p>
          <p className="text-muted-foreground">
            <strong className="text-ink">Contact Email:</strong> {values.email}
          </p>
          {values.phone && (
            <p className="text-muted-foreground">
              <strong className="text-ink">Phone:</strong> {values.phone}
            </p>
          )}
        </div>

        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 leading-snug max-w-md mx-auto">
          For urgent live support, call{" "}
          <LineLink href={phoneHref(settings.primaryPhone)} className="font-bold">
            {settings.primaryPhone}
          </LineLink>
          .
        </div>

        <Button variant="outline" size="sm" onClick={handleReset} className="text-xs font-semibold gap-1.5">
          <RotateCcw className="size-3.5" />
          Submit Another Request
        </Button>
      </div>
    )
  }

  const describedBy = (name: FieldName) => (errors[name] ? `contact-${name}-error` : undefined)

  return (
    <div data-motion="softReveal" className="p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-xs text-left space-y-5">
      <div className="border-b border-border/60 pb-3">
        <h3 className="text-base sm:text-lg font-bold text-ink tracking-tight">Send Technical Requirements</h3>
        <p className="text-xs text-muted-foreground mt-0.5">Provide your contact details and desired SAP landscape specifications.</p>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Honeypot: hidden from people and assistive technology. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label>
            Website
            <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="contact-fullName" className="text-xs font-bold text-ink">
              Full Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="contact-fullName"
              type="text"
              required
              autoComplete="name"
              placeholder="e.g. Rahul Sharma"
              value={values.fullName}
              onChange={set("fullName")}
              aria-invalid={Boolean(errors.fullName) || undefined}
              aria-describedby={describedBy("fullName")}
              className="text-xs h-10 rounded-xl"
            />
            <FieldError id="contact-fullName-error" message={errors.fullName} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-email" className="text-xs font-bold text-ink">
              Business Email <span className="text-destructive">*</span>
            </label>
            <Input
              id="contact-email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@company.com"
              value={values.email}
              onChange={set("email")}
              aria-invalid={Boolean(errors.email) || undefined}
              aria-describedby={describedBy("email")}
              className="text-xs h-10 rounded-xl"
            />
            <FieldError id="contact-email-error" message={errors.email} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="contact-phone" className="text-xs font-bold text-ink">Phone / WhatsApp</label>
            <Input
              id="contact-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+91-XXXXX-XXXXX"
              value={values.phone}
              onChange={set("phone")}
              aria-invalid={Boolean(errors.phone) || undefined}
              aria-describedby={describedBy("phone")}
              className="text-xs h-10 rounded-xl"
            />
            <FieldError id="contact-phone-error" message={errors.phone} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-company" className="text-xs font-bold text-ink">Company / Organization</label>
            <Input
              id="contact-company"
              type="text"
              autoComplete="organization"
              placeholder="e.g. Sun Metallics Ltd."
              value={values.company}
              onChange={set("company")}
              aria-invalid={Boolean(errors.company) || undefined}
              aria-describedby={describedBy("company")}
              className="text-xs h-10 rounded-xl"
            />
            <FieldError id="contact-company-error" message={errors.company} />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-interest" className="text-xs font-bold text-ink">Interest / Solution Area</label>
          <Input
            id="contact-interest"
            type="text"
            placeholder="e.g. SAP S/4HANA Cloud Hosting, 24x7 Basis Support"
            value={values.interest}
            onChange={set("interest")}
            aria-invalid={Boolean(errors.interest) || undefined}
            aria-describedby={describedBy("interest")}
            className="text-xs h-10 rounded-xl"
          />
          <FieldError id="contact-interest-error" message={errors.interest} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-message" className="text-xs font-bold text-ink">
            Technical Requirements & Details <span className="text-destructive">*</span>
          </label>
          <Textarea
            id="contact-message"
            required
            rows={4}
            placeholder="Please share number of users, preferred deployment (Cloud/On-Premises), desired timeline, or current system dump issues..."
            value={values.message}
            onChange={set("message")}
            aria-invalid={Boolean(errors.message) || undefined}
            aria-describedby={describedBy("message")}
            className="text-xs rounded-xl"
          />
          <FieldError id="contact-message-error" message={errors.message} />
        </div>

        <div className="pt-2">
          <Button type="submit" size="lg" disabled={pending} className="w-full text-xs font-bold gap-2 h-11">
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
            <span>{pending ? "Sending…" : "Submit Technical Inquiry"}</span>
          </Button>
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          We respect your privacy. All information is held confidential under our{" "}
          <LineLink href="/policies/privacy-policy" className="font-semibold text-ink">
            Privacy Policy
          </LineLink>
          .
        </p>
      </form>
    </div>
  )
}
