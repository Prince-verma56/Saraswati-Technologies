import * as React from "react"
import { MapPin, Phone, Mail, Clock, AlertCircle } from "lucide-react"

export function ContactDetails() {
  return (
    <div className="space-y-6 text-left">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2">
          <span className="w-5 h-0.5 bg-primary rounded-full" />
          <span className="text-xs font-bold tracking-widest text-primary uppercase">
            Official Channels
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
          Connect With Our Technical Desk
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Whether you need a custom SAP server quotation, landscape migration scoping, or emergency Basis support, our engineers are ready to assist.
        </p>
      </div>

      <div className="space-y-4 pt-2">
        {/* Phone Numbers */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Phone className="size-4 text-primary" />
            <span>Direct Engineering & Support Lines</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
            <a
              href="tel:+917014621884"
              className="p-2.5 rounded-xl bg-surface hover:bg-surface-soft border border-border/60 font-semibold text-primary transition-colors flex items-center justify-between"
            >
              <span>+91-701-462-1884</span>
              <span className="text-[10px] text-muted-foreground">Primary</span>
            </a>
            <a
              href="tel:+918384901718"
              className="p-2.5 rounded-xl bg-surface hover:bg-surface-soft border border-border/60 font-semibold text-primary transition-colors flex items-center justify-between"
            >
              <span>+91-838-490-1718</span>
              <span className="text-[10px] text-muted-foreground">Secondary</span>
            </a>
          </div>
        </div>

        {/* Email */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Mail className="size-4 text-primary" />
            <span>Official Email Address</span>
          </div>
          <a
            href="mailto:support@saraswatitechnologies.in"
            className="block p-2.5 rounded-xl bg-surface hover:bg-surface-soft border border-border/60 text-xs font-semibold text-primary transition-colors"
          >
            support@saraswatitechnologies.in
          </a>
        </div>

        {/* Facility Address */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <MapPin className="size-4 text-primary" />
            <span>Headquarters & NOC Facility</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed pl-6">
            RV-2, Ridhi Sidhi Enclave, Phase 1, Behind Ridhi Sidhi Mall,
            <br />
            Sri Ganganagar, Rajasthan 335001, India.
          </p>
        </div>

        {/* Timings */}
        <div className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs flex items-center gap-3">
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Clock className="size-4" />
          </div>
          <div className="text-xs">
            <span className="font-bold text-ink block">Operational Timings</span>
            <span className="text-muted-foreground">24x7x365 Round-the-Clock NOC Coverage</span>
          </div>
        </div>

        {/* Emergency Escalation Note */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
          <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 space-y-0.5">
            <p className="font-bold">Urgent Production Outage?</p>
            <p className="text-[11px] text-amber-900/90 leading-relaxed">
              If your live SAP system is halted by an unhandled dump or lock deadlock, call our primary phone directly for immediate P1 technical intervention.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
