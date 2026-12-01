import Link from "next/link"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { Quote, ArrowUpRight, CheckCircle2 } from "lucide-react"
import { VERIFIED_TESTIMONIALS } from "@/data/mock/homepage-data"

export function TestimonialsSection() {
  return (
    <section className="w-full py-14 sm:py-20 bg-background" aria-labelledby="testimonials-heading">
      <Container>
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="w-4 h-0.5 bg-primary/70 rounded-full" />
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Customer Proof
              </span>
            </div>
            <h2
              id="testimonials-heading"
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink tracking-tight"
            >
              Trusted by Enterprise Leaders Worldwide
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
              Authentic feedback from directors, SAP practice heads, and executives who rely on
              Saraswati Technologies for mission-critical SAP hosting.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="self-start sm:self-auto gap-1.5 rounded-full border-border bg-white text-xs font-semibold hover:border-primary/40 hover:text-primary shrink-0"
            render={<Link href="/reviews" />}
          >
            <span>View All Client Stories</span>
            <ArrowUpRight className="size-3.5" />
          </Button>
        </div>

        {/* Testimonials Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VERIFIED_TESTIMONIALS.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between p-6 rounded-2xl bg-white border border-border shadow-xs hover:border-primary/40 hover:shadow-card transition-all"
            >
              <div className="space-y-4">
                <div className="size-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <Quote className="size-4" />
                </div>
                <p className="text-xs sm:text-sm text-body leading-relaxed italic">
                  &ldquo;{item.quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-border/60 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-ink">{item.name}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {item.role}, {item.company}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
                  <CheckCircle2 className="size-3 shrink-0" />
                  <span>Verified Client</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
