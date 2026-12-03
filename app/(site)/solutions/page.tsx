import type { Metadata } from "next"
import { buildMetadata } from "@/lib/content/seo"
import { SolutionsHero } from "@/components/solutions/solutions-hero"
import { SolutionsGrid } from "@/components/solutions/solutions-grid"
import { ConnectedInfrastructure } from "@/components/solutions/connected-infrastructure"
import { SolutionsComparison } from "@/components/solutions/solutions-comparison"
import { ContactCta } from "@/components/home/contact-cta"
import { PageFeedback } from "@/components/content/page-feedback"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "solutions", {
    title: "SAP Infrastructure Solutions | Cloud & On-Premises Hosting",
    description:
      "Architectural blueprints for mission-critical SAP ERP, S/4HANA, and HANA in-memory databases with 24x7 Basis administration and 99.9% uptime SLA.",
    path: "/solutions",
  })
}

export default function SolutionsPage() {
  return (
    <div className="w-full">
      <SolutionsHero />
      <SolutionsGrid />
      <ConnectedInfrastructure />
      <SolutionsComparison />
      <PageFeedback question="Was this solutions overview helpful?" />
      <div className="pt-[clamp(4rem,2.75rem+4.2vw,7rem)]">
        <ContactCta
          eyebrow="Architecture consultation"
          title="Ready to deploy or migrate your SAP landscape?"
          description="Talk to our Basis team about sizing, cloud or on-premises hosting, and the move itself."
          ctaLabel="Start a conversation"
        />
      </div>
    </div>
  )
}
