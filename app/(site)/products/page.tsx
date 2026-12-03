import { Suspense } from "react"
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer"
import { CatalogueSkeleton } from "@/components/feedback/skeletons"
import type { Metadata } from "next"
import { buildMetadata } from "@/lib/content/seo"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "products", {
    title: "SAP Product Catalogue & Server Environments",
    description:
      "Explore 50+ verified SAP Cloud and On-Premises server configurations, ERP systems, and Basis managed environments.",
    path: "/products",
  })
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <CatalogueExplorer />
    </Suspense>
  )
}
