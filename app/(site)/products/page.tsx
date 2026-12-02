import { Suspense } from "react"
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer"
import { CatalogueSkeleton } from "@/components/feedback/skeletons"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "SAP Product Catalogue & Server Environments",
  description:
    "Explore 50+ verified SAP Cloud and On-Premises server configurations, ERP systems, and Basis managed environments.",
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <CatalogueExplorer />
    </Suspense>
  )
}
