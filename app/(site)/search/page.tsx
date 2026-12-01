import { Suspense } from "react"
import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { SearchView } from "@/components/search/search-view"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Search SAP Server Environments & Modules | Saraswati Technologies",
  description:
    "Quickly search 50+ SAP cloud and on-premises server environments, ECC 6.0 IDES, S/4HANA releases, and Basis solutions.",
}

function SearchFallback() {
  return (
    <div className="py-12">
      <Container>
        <div className="max-w-xl mx-auto space-y-4 mb-8 text-center">
          <Skeleton className="h-6 w-32 mx-auto rounded-full" />
          <Skeleton className="h-10 w-80 mx-auto rounded-lg" />
          <Skeleton className="h-12 w-full rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      </Container>
    </div>
  )
}

export default function SearchPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <Suspense fallback={<SearchFallback />}>
          <SearchView />
        </Suspense>
      </Container>
    </div>
  )
}
