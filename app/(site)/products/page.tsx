import { Suspense } from "react"
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer"
import { Container } from "@/components/layout/container"
import { Skeleton } from "@/components/ui/skeleton"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "SAP Product Catalogue & Server Environments",
  description:
    "Explore 50+ verified SAP Cloud and On-Premises server configurations, ERP systems, and Basis managed environments.",
}

function CatalogueFallback() {
  return (
    <div className="py-16">
      <Container>
        <div className="space-y-4 max-w-xl mb-8">
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="h-10 w-96 rounded-lg" />
          <Skeleton className="h-5 w-80 rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Skeleton className="h-96 rounded-2xl hidden md:block" />
          <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        </div>
      </Container>
    </div>
  )
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<CatalogueFallback />}>
      <CatalogueExplorer />
    </Suspense>
  )
}
