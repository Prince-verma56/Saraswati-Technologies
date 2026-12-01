import type { Metadata } from "next"
import { ReviewsHero } from "@/components/reviews/reviews-hero"
import { ReviewsGrid } from "@/components/reviews/reviews-grid"

export const metadata: Metadata = {
  title: "Client Stories & Enterprise Reviews | Saraswati Technologies",
  description:
    "Verified feedback from corporate directors, consulting founders, and SAP heads hosted by Saraswati Technologies across manufacturing, logistics, and consulting sectors.",
}

export default function ReviewsPage() {
  return (
    <div className="w-full">
      <ReviewsHero />
      <ReviewsGrid />
    </div>
  )
}
