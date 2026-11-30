import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Search SAP Systems & Services",
  description: "Search SAP server access environments, modules, and managed services by keyword or acronym.",
}

export default function SearchPage() {
  return (
    <RoutePlaceholder
      title="Search SAP Systems & Services"
      badge="Global Discovery"
      description="URL-driven search interface to discover SAP products, modules, solutions, and policies."
      targetPhase="Phase 04 (Product Catalogue & Search)"
      highlights={[
        "Query URL state preservation (?q=...)",
        "Keyword matching across title, module acronyms, release versions, and descriptions",
        "Zero-state handling with helpful suggested search queries",
      ]}
    />
  )
}
