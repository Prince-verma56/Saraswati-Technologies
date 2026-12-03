import type { Metadata } from "next"
import { buildMetadata } from "@/lib/content/seo"
import { ReviewsHero } from "@/components/reviews/reviews-hero"
import { ReviewsGrid } from "@/components/reviews/reviews-grid"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "reviews", {
    title: "Client Stories & Enterprise Reviews | Saraswati Technologies",
    description:
      "Verified feedback from corporate directors, consulting founders, and SAP heads hosted by Saraswati Technologies across manufacturing, logistics, and consulting sectors.",
    path: "/reviews",
  })
}

export default function ReviewsPage() {
  return (
    <div className="w-full">
      <ReviewsHero />
      <ReviewsGrid />
    </div>
  )
}
