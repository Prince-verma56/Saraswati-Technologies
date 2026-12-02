"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Send, CheckCircle2, RotateCcw, AlertCircle } from "lucide-react"

export function ContactForm() {
  const searchParams = useSearchParams()
  const initialProduct = searchParams.get("product") || ""
  const initialService = searchParams.get("service") || ""

  const [fullName, setFullName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [company, setCompany] = React.useState("")
  const [interest, setInterest] = React.useState(
    initialProduct ? `Product: ${initialProduct}` : initialService ? `Service: ${initialService}` : "General Inquiry"
  )
  const [message, setMessage] = React.useState("")

  const [isSubmitted, setIsSubmitted] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!fullName.trim() || !email.trim() || !message.trim()) {
      setErrorMsg("Please fill in your name, email, and requirements message.")
      return
    }

    setErrorMsg("")
    setIsSubmitted(true)
  }

  const handleReset = () => {
    setIsSubmitted(false)
    setFullName("")
    setEmail("")
    setPhone("")
    setCompany("")
    setMessage("")
  }

  if (isSubmitted) {
    return (
      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-emerald-500/30 shadow-card text-center space-y-5 animate-in fade-in duration-300">
        <div className="size-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="size-8" />
        </div>

        <div className="space-y-1.5">
          <Badge className="bg-emerald-600 text-white text-xs">
            Inquiry Registered
          </Badge>
          <h3 className="text-xl font-bold text-ink tracking-tight">
            Thank You, {fullName}!
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">
            Your SAP infrastructure inquiry has been recorded. Our senior Basis engineering desk in Sri Ganganagar will review your technical specifications and contact you shortly.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border/70 text-left text-xs space-y-1 max-w-sm mx-auto">
          <p className="text-muted-foreground">
            <strong className="text-ink">Reference Topic:</strong> {interest}
          </p>
          <p className="text-muted-foreground">
            <strong className="text-ink">Contact Email:</strong> {email}
          </p>
          {phone && (
            <p className="text-muted-foreground">
              <strong className="text-ink">Phone:</strong> {phone}
            </p>
          )}
        </div>

        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 leading-snug max-w-md mx-auto">
          <strong>Demo Notice:</strong> This frontend prototype has captured your request locally. For urgent live support, call <LineLink href="tel:+917014621884" className="font-bold">+91-701-462-1884</LineLink>.
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleReset}
          className="text-xs font-semibold gap-1.5"
        >
          <RotateCcw className="size-3.5" />
          Submit Another Request
        </Button>
      </div>
    )
  }

  return (
    <div data-motion="softReveal" className="p-6 sm:p-8 rounded-3xl bg-white border border-border/80 shadow-xs text-left space-y-5">
      <div className="border-b border-border/60 pb-3">
        <h3 className="text-base sm:text-lg font-bold text-ink tracking-tight">
          Send Technical Requirements
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Provide your contact details and desired SAP landscape specifications.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">
              Full Name <span className="text-destructive">*</span>
            </label>
            <Input
              type="text"
              required
              placeholder="e.g. Rahul Sharma"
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
            <label className="text-xs font-bold text-ink">Phone / WhatsApp</label>
            <Input
              type="tel"
              placeholder="+91-XXXXX-XXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="text-xs h-10 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink">Company / Organization</label>
            <Input
              type="text"
              placeholder="e.g. Sun Metallics Ltd."
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="text-xs h-10 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-ink">Interest / Solution Area</label>
          <Input
            type="text"
            placeholder="e.g. SAP S/4HANA Cloud Hosting, 24x7 Basis Support"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
            className="text-xs h-10 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-ink">
            Technical Requirements & Details <span className="text-destructive">*</span>
          </label>
          <Textarea
            required
            rows={4}
            placeholder="Please share number of users, preferred deployment (Cloud/On-Premises), desired timeline, or current system dump issues..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="text-xs rounded-xl"
          />
        </div>

        <div className="pt-2">
          <Button type="submit" size="lg" className="w-full text-xs font-bold gap-2 h-11">
            <Send className="size-3.5" />
            <span>Submit Technical Inquiry</span>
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
