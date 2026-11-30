import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "SAP Product Catalogue",
  description: "Search, filter, and discover over 50 verified SAP Cloud and On-Premises server environments.",
}

export default function ProductsPage() {
  return (
    <RoutePlaceholder
      title="SAP Product Catalogue"
      badge="Full Catalogue"
      description="Full searchable and filterable directory of 50+ SAP server environments, including Cloud and On-Premises configurations."
      targetPhase="Phase 04 (Product Catalogue & Search)"
      highlights={[
        "Verified deployment categorization: SAP Cloud Servers and SAP On-Premises Servers",
        "Full-text search by SAP module, acronym, and release version",
        "Transparent pricing policy: clear indication of support charges and billing duration options",
        "Direct link to product detail screens and technical specification overviews",
      ]}
    />
  )
}
