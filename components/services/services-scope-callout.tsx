import * as React from "react"
import Link from "next/link"
import { Container } from "@/components/layout/container"
import { ShieldAlert, CheckCircle2, XCircle, ArrowRight } from "lucide-react"

export function ServicesScopeCallout() {
  return (
    <section className="py-12 bg-amber-500/5 border-y border-amber-500/20">
      <Container>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-widest">
                Compliance & Operational Boundary
              </span>
              <h3 className="text-lg sm:text-xl font-extrabold text-ink tracking-tight">
                Clear Scope of Technical Support Services
              </h3>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            To ensure complete legal compliance and clarity, Saraswati Technologies defines clear operational boundaries between technical system infrastructure and functional business customization.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* What is Included */}
            <div className="p-5 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="size-4" />
                <span>INCLUDED: Technical Basis Scope</span>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>24x7 infrastructure uptime, server hardware, and network telemetry.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>SAP Kernel patching, Support Package Stacks (SPS), and security notes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>SAP HANA database administration, memory sizing, and transaction log management.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>High-performance remote access gateways and automated daily backup routines.</span>
                </li>
              </ul>
            </div>

            {/* What is Excluded */}
            <div className="p-5 rounded-2xl bg-white border border-border/80 shadow-2xs space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-700">
                <XCircle className="size-4" />
                <span>EXCLUDED: Functional & Training Scope</span>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-rose-500 font-bold">✕</span>
                  <span>No functional IMG configuration or custom ABAP business logic fixes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-rose-500 font-bold">✕</span>
                  <span>No end-user software training, instructional courses, or exam tips/tricks.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-rose-500 font-bold">✕</span>
                  <span>No distribution or sale of copyrighted SAP proprietary software materials.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-rose-500 font-bold">✕</span>
                  <span>Charges cover hosting, compute power, and Basis technical support only.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
            <span>
              All systems operate under SAP NCL guidelines. Trademarks belong to their respective owners.
            </span>
            <Link
              href="/policies/disclaimer"
              className="text-primary font-bold hover:underline inline-flex items-center gap-1 shrink-0 ml-4"
            >
              <span>Read Full Disclaimer</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </Container>
    </section>
  )
}
