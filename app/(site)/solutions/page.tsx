import type { Metadata } from "next"
import { SolutionsHero } from "@/components/solutions/solutions-hero"
import { SolutionsGrid } from "@/components/solutions/solutions-grid"
import { SolutionsComparison } from "@/components/solutions/solutions-comparison"
import { SolutionsCta } from "@/components/solutions/solutions-cta"
import { PageFeedback } from "@/components/content/page-feedback"

export const metadata: Metadata = {
  title: "SAP Infrastructure Solutions | Cloud & On-Premises Hosting",
  description:
    "Architectural blueprints for mission-critical SAP ERP, S/4HANA, and HANA in-memory databases with 24x7 Basis administration and 99.9% uptime SLA.",
}

export default function SolutionsPage() {
  return (
    <div className="w-full">
      <SolutionsHero />
      <SolutionsGrid />
      <SolutionsComparison />
      <PageFeedback question="Was this solutions overview helpful?" />
      <SolutionsCta />
    </div>
  )
}
