import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, Phone } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { COMPANY_CONTACT_DETAILS } from "@/content/footer"

/**
 * Closing consultation call. Restrained on purpose: one sentence, one primary
 * action and the published support line, over the deep navy the rest of the
 * site reserves for its strongest moments.
 */
export function AboutCta({ phone = COMPANY_CONTACT_DETAILS.phones[0] }: { phone?: string } = {}) {
  return (
    <section className="section-y-tight bg-background" aria-labelledby="about-cta-heading">
      <Container>
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-brand-night px-6 py-12 sm:px-12 sm:py-16">
          <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.4),transparent)]" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 size-[26rem] rounded-full bg-[radial-gradient(closest-side,rgba(115,86,245,0.28),transparent)]" />

          <div className="relative grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p data-motion="softReveal" className="text-eyebrow text-[#8fb6ff]">
                Start a conversation
              </p>
              <h2 id="about-cta-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-white">
                Tell us what you need to run.
              </h2>
              <p data-motion="softReveal" data-motion-delay="0.2" className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/75">
                Send us the modules, the release and roughly how many people will use it. We will come back with a sized environment and the commercials behind it.
              </p>
            </div>

            <div data-motion="softReveal" data-motion-delay="0.3" className="flex flex-wrap items-center gap-3 lg:col-span-5 lg:justify-end">
              <Button className="h-12 gap-2 rounded-full bg-white px-7 text-sm font-bold text-brand-night hover:bg-[#e8efff]" render={<Link href="/contact" />}>
                Request a consultation
                <ArrowUpRight className="size-4" />
              </Button>
              <a
                href={`tel:${phone.replace(/[^+\d]/g, "")}`}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-colors hover:border-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Phone aria-hidden="true" className="size-4" />
                {phone}
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
