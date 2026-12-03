import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { MapPin, Phone, Clock, ArrowRight } from "lucide-react"
import { COMPANY_CONTACT_DETAILS } from "@/content/footer"

/** `phone` comes from Company Settings; the verified default is the primary support line. */
export function AboutFacility({ phone = COMPANY_CONTACT_DETAILS.phones[0] }: { phone?: string } = {}) {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="rounded-3xl border border-border/80 bg-white p-6 sm:p-10 md:p-12 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Info */}
            <div className="lg:col-span-7 space-y-4 text-left">
              <div className="inline-flex items-center gap-2">
                <span className="text-xs font-bold tracking-widest text-primary uppercase">
                  Operations Center
                </span>
              </div>

              <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
                Our 24x7 Network Operations Center (NOC)
              </h2>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Rather than operating through faceless virtual intermediaries, our engineering desk operates directly from our physical operations center in Sri Ganganagar, Rajasthan. Our team monitors server health, investigates dumps, and assists enterprise clients around the clock.
              </p>

              <div className="space-y-3 pt-2 text-xs">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-surface border border-border/70">
                  <MapPin className="size-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-ink block">Physical Facility</span>
                    <span className="text-muted-foreground">
                      RV-2, Ridhi Sidhi Enclave, Phase 1, Behind Ridhi Sidhi Mall, Sri Ganganagar, Rajasthan 335001, India.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-surface border border-border/70">
                    <Clock className="size-4 text-primary shrink-0" />
                    <div>
                      <span className="font-bold text-ink block text-[11px]">NOC Coverage</span>
                      <span className="text-[11px] text-muted-foreground">24x7x365 Continuous</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-surface border border-border/70">
                    <Phone className="size-4 text-primary shrink-0" />
                    <div>
                      <span className="font-bold text-ink block text-[11px]">Direct Escalation</span>
                      <span className="text-[11px] text-muted-foreground">{phone}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  className="text-xs font-bold gap-1.5"
                  render={<Link href="/contact" />}
                >
                  <span>Connect With Our Team</span>
                  <ArrowRight className="size-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs font-semibold"
                  render={<Link href="/services" />}
                >
                  View Technical Scope
                </Button>
              </div>
            </div>

            {/* Right Honest Visual Panel */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-surface-soft/60 border border-border/80 text-left space-y-4">
              <span className="text-xs font-bold text-ink uppercase tracking-wider block">
                Facility Credentials
              </span>
              <div className="space-y-2.5 text-xs text-muted-foreground">
                <div className="flex items-center justify-between py-2 border-b border-border/60">
                  <span>Power Redundancy</span>
                  <span className="font-semibold text-ink">Dual-Grid + UPS Battery Backup</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-border/60">
                  <span>Network Carrier</span>
                  <span className="font-semibold text-ink">Multi-Tier Redundant Fiber</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-border/60">
                  <span>On-Premises Hardware</span>
                  <span className="font-semibold text-ink">Supermicro & Dell Enterprise Racks</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-border/60">
                  <span>Cloud Peering</span>
                  <span className="font-semibold text-ink">Direct Mumbai & Pune Regions</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span>Escalation Response</span>
                  <span className="font-semibold text-emerald-600">Sub-30 Minute Telemetry P1</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
