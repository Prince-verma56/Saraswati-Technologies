import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Clock, MapPin, Phone, ShieldCheck } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { BusinessRegistration, SapPartnerProfileLink } from "@/components/site/business-registration"
import { PostalAddress } from "@/components/site/postal-address"
import type { PublicBusinessIdentity } from "@/lib/admin/validation/business-identity"
import { COMPANY_CONTACT_DETAILS } from "@/content/footer"

/**
 * The operations centre, told with the facts the company itself publishes: the
 * Sri Ganganagar address, 24×7×365 operation, the direct escalation numbers and
 * the SAP PE Service Partner relationship held since 2021.
 *
 * Earlier drafts of this section listed hardware brands, power topology,
 * carrier redundancy, cloud peering regions and a P1 response time. None of
 * those are published by the business, so they are not shown here; they are
 * recorded in brain/06-execution/ABOUT_PAGE_REDESIGN_REPORT.md for the owner to
 * verify before anybody publishes them.
 *
 * `phone` comes from Company Settings; the verified default is the primary support line.
 */
export function AboutFacility({ phone = COMPANY_CONTACT_DETAILS.phones[0], identity }: { phone?: string; identity?: PublicBusinessIdentity } = {}) {
  const facts = [
    { icon: MapPin, label: "Physical facility", value: <PostalAddress value={COMPANY_CONTACT_DETAILS.address} /> },
    { icon: Clock, label: "Operating hours", value: "24×7×365, continuous." },
    { icon: Phone, label: "Direct escalation", value: phone },
    { icon: ShieldCheck, label: "SAP relationship", value: "SAP PartnerEdge Service Partner since 2021." },
  ]

  return (
    <section className="section-y bg-background" aria-labelledby="about-facility-heading">
      <Container>
        <div className="surface-card overflow-hidden rounded-[2rem]">
          <div className="grid lg:grid-cols-12">
            {/* Visual */}
            <div className="relative order-first min-h-[16rem] lg:order-last lg:col-span-5 lg:min-h-full">
              <Image
                src="/images/experience/infrastructure-security.webp"
                alt="Secured infrastructure inside an operations facility"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/55 via-brand-night/10 to-transparent lg:bg-gradient-to-r" />
            </div>

            {/* Copy */}
            <div className="lg:col-span-7 p-6 sm:p-10 md:p-12">
              <p data-motion="softReveal" className="text-eyebrow text-primary">
                Operations centre
              </p>
              <h2 id="about-facility-heading" data-motion="lines" data-motion-delay="0.1" className="text-section mt-4 text-ink">
                One desk, in one place, around the clock
              </h2>
              <p data-motion="softReveal" data-motion-delay="0.2" className="mt-5 max-w-xl text-[15px] leading-relaxed text-body">
                Our engineering desk works from our own operations centre in Sri Ganganagar, Rajasthan. The team watches server health, investigates dumps and answers clients directly — not through an intermediary.
              </p>

              <dl data-motion="staggerReveal" data-motion-children="slideIn" className="mt-8 grid gap-3 sm:grid-cols-2">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="rounded-2xl border border-ink/8 bg-brand-mist/60 p-4">
                    <dt className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.13em] text-body/70">
                      <Icon aria-hidden="true" className="size-3.5 text-primary" />
                      {label}
                    </dt>
                    <dd className="mt-1.5 text-[13px] font-semibold leading-relaxed text-ink">{value}</dd>
                  </div>
                ))}
              </dl>

              {/* Corporate identity: the SAP partner profile link, and the
                  statutory identifiers once they are approved for publication.
                  Compact on purpose — this is a company page, not a form. */}
              {(identity?.hasPublishedIdentifiers || identity?.sapPartnerProfileUrl) && (
                <div data-motion="softReveal" className="mt-8 border-t border-ink/8 pt-6">
                  <BusinessRegistration identity={identity} />
                  <SapPartnerProfileLink
                    href={identity.sapPartnerProfileUrl}
                    className={identity.hasPublishedIdentifiers ? "mt-4" : undefined}
                  />
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button className="h-11 gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-primary" render={<Link href="/contact" />}>
                  Connect with our team
                  <ArrowRight className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-11 rounded-full border-ink/15 px-6 text-sm font-semibold text-ink hover:border-primary/40 hover:text-primary"
                  render={<Link href="/services" />}
                >
                  View technical scope
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
