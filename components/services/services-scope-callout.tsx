import { ArrowRight, Check, Minus } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"

const INCLUDED = [
  "Infrastructure availability, server hardware and network monitoring",
  "SAP kernel patching, support package stacks and security notes",
  "SAP HANA administration, memory sizing and log management",
  "Remote access gateways and scheduled backup routines",
]

const EXCLUDED = [
  "Functional IMG configuration or custom ABAP fixes",
  "Training, courses or exam preparation delivered by us",
  "Distribution or sale of SAP copyrighted software or material",
  "Charges cover hosting, compute and Basis support only",
]

/**
 * Support boundary, summarised from the company disclaimer.
 *
 * The "not included" column is worded to stay true next to the SAP Learning Hub
 * block above it: training and exam preparation are not delivered by Saraswati
 * Technologies. Reselling access to SAP's own learning subscription is a
 * different thing, and the footnote says so rather than leaving a reader to
 * reconcile two sections that look contradictory.
 */
export function ServicesScopeCallout() {
  return (
    <section className="section-y-tight border-y border-border/70 bg-brand-mist/50" aria-labelledby="scope-heading">
      <Container>
        <SectionHeading
          eyebrow="Support boundary"
          id="scope-heading"
          title="A clear scope of technical support"
          description="Saraswati Technologies supports the technical (Basis) layer of your SAP systems. Functional consulting and training are outside that scope."
        />
        <div data-motion="staggerReveal" className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-[1.5rem] border border-border/80 bg-white p-6 sm:p-8">
            <p className="text-eyebrow text-primary">Included</p>
            <ul className="mt-5 space-y-4">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] leading-relaxed text-ink">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[1.5rem] border border-dashed border-ink/15 bg-white/60 p-6 sm:p-8">
            <p className="text-eyebrow text-muted-foreground">Not included</p>
            <ul className="mt-5 space-y-4">
              {EXCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] leading-relaxed text-body">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/[0.06] text-ink/60">
                    <Minus className="size-3.5" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-6 text-[13.5px] leading-relaxed text-body/80">
          Saraswati Technologies does not deliver SAP training. Where a learning subscription is offered, it is{" "}
          <LineLink href="#sap-learning-hub" className="font-semibold text-primary">
            access to SAP Learning Hub
          </LineLink>
          {" "}— the content, sessions, practice systems and exams are SAP&rsquo;s.
        </p>
        <p className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-body/80">
          <span>All systems operate under SAP NCL guidelines. Trademarks belong to their respective owners.</span>
          <LineLink href="/policies/disclaimer" className="gap-1.5 font-semibold text-primary">
            Read the full disclaimer <ArrowRight aria-hidden="true" className="size-3.5" />
          </LineLink>
        </p>
      </Container>
    </section>
  )
}
