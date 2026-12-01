import type { Metadata } from "next"
import { ServicesHero } from "@/components/services/services-hero"
import { ServicesList } from "@/components/services/services-list"
import { ServicesScopeCallout } from "@/components/services/services-scope-callout"
import { ServicesCta } from "@/components/services/services-cta"
import { PageFeedback } from "@/components/content/page-feedback"

export const metadata: Metadata = {
  title: "SAP Managed Services & Technical Basis Support | 24x7 NOC",
  description:
    "End-to-end technical SAP Basis support, proactive system telemetry, database health optimization, and landscape migration assistance from Saraswati Technologies.",
}

export default function ServicesPage() {
  return (
    <div className="w-full">
      <ServicesHero />
      <ServicesList />
      <ServicesScopeCallout />
      <PageFeedback question="Was this services overview useful?" />
      <ServicesCta />
    </div>
  )
}
