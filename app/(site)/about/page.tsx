import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "About Saraswati Technologies",
  description: "Company history, verified facts, technology partners, and technical service delivery model.",
}

export default function AboutPage() {
  return (
    <RoutePlaceholder
      title="About Saraswati Technologies"
      badge="Company Story"
      description="Providing enterprise SAP hosting, remote server access, and managed technical infrastructure since 2015."
      targetPhase="Phase 06 (Secondary Public Pages)"
      highlights={[
        "Company history: offering SAP hosting and remote server access since 2015",
        "Verified head office: Sri Ganganagar, Rajasthan with 24x7x365 operations center",
        "Delivery philosophy: transparent technical Basis support, verified licensing, and rapid turnaround",
        "Technology partnerships: verified cloud infrastructure and operating system platforms",
      ]}
    />
  )
}
