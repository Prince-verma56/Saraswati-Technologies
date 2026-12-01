import type { Metadata } from "next"
import { AboutHero } from "@/components/about/about-hero"
import { AboutStory } from "@/components/about/about-story"
import { AboutTimeline } from "@/components/about/about-timeline"
import { AboutFacility } from "@/components/about/about-facility"
import { PageFeedback } from "@/components/content/page-feedback"

export const metadata: Metadata = {
  title: "About Us | SAP Hosting & Basis Managed Services Since 2015",
  description:
    "Learn about Saraswati Technologies: founded in 2015 in Sri Ganganagar, Rajasthan, an authorized SAP PE Service Partner hosting 500+ systems with 24x7 NOC operations.",
}

export default function AboutPage() {
  return (
    <div className="w-full">
      <AboutHero />
      <AboutStory />
      <AboutTimeline />
      <AboutFacility />
      <PageFeedback question="Did this page answer your questions about Saraswati Technologies?" />
    </div>
  )
}
