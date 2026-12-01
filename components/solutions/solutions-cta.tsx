import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { Phone, ArrowRight, ShieldCheck } from "lucide-react"

export function SolutionsCta() {
  return (
    <section className="py-16 sm:py-20 bg-background">
      <Container>
        <div className="rounded-3xl bg-gradient-to-br from-ink via-slate-900 to-primary/90 text-white p-8 sm:p-12 md:p-14 shadow-card relative overflow-hidden">
          {/* Subtle Accent Glow */}
          <div className="absolute top-0 right-0 -z-0 size-72 rounded-full bg-primary/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-semibold backdrop-blur-xs">
              <ShieldCheck className="size-3.5 text-emerald-400" />
              <span>Dedicated Technical Scoping & Architecture</span>
            </div>

            <h2 data-motion="textLineReveal" className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Ready to Deploy or Migrate Your SAP Landscape?
            </h2>

            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              Connect with our senior Basis architects in Sri Ganganagar, Rajasthan for custom memory sizing, network latency verification, and rapid 24–48 hour provisioning.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Button
                size="lg"
                className="bg-white text-ink hover:bg-white/90 text-xs sm:text-sm font-bold gap-2"
                render={<Link href="/contact" />}
              >
                <span>Initiate Server Scoping</span>
                <ArrowRight className="size-4" />
              </Button>

              <Button
                variant="outline"
                size="lg"
                className="border-white/20 text-white hover:bg-white/10 text-xs sm:text-sm font-semibold gap-2"
                render={<a href="tel:+917014621884" />}
              >
                <Phone className="size-4" />
                <span>+91-701-462-1884</span>
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
