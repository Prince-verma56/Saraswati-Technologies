import type { Metadata } from "next"
import { ServicesHero } from "@/components/services/services-hero"
import { ServicesList } from "@/components/services/services-list"
import { ServicesScopeCallout } from "@/components/services/services-scope-callout"
import { PageFeedback } from "@/components/content/page-feedback"
import { ContactCta } from "@/components/home/contact-cta"

export const metadata: Metadata = {
  title: "SAP Managed Services & Technical Basis Support",
  description:
    "Technical SAP Basis support from Saraswati Technologies: system monitoring, Basis administration, kernel and SPS maintenance, HANA administration, migrations and backups.",
}

export default function ServicesPage() {
  return (
    <div className="w-full">
      <ServicesHero />
      <ServicesList />
      <ServicesScopeCallout />
      <PageFeedback question="Was this services overview useful?" />
      <div className="pt-[clamp(4rem,2.75rem+4.2vw,7rem)]">
        <ContactCta
          eyebrow="Technical consultation"
          title="Need expert SAP infrastructure support?"
          description="Discuss performance issues, patch schedules or a migration roadmap with our Basis team."
          ctaLabel="Schedule a consultation"
        />
      </div>
    </div>
  )
}
