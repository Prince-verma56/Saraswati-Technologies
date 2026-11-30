import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contact & Quote Request",
  description: "Reach the Saraswati Technologies 24x7 Basis support team and request custom architecture quotes.",
}

export default function ContactPage() {
  return (
    <RoutePlaceholder
      title="Contact & Architecture Quote Request"
      badge="Customer Communications"
      description="Connect directly with our 24x7 technical Basis operations team in Sri Ganganagar, Rajasthan."
      targetPhase="Phase 06 (Secondary Public Pages)"
      highlights={[
        "Verified office: RV-2, Ridhi Sidhi Enclave, Phase 1, Behind Ridhi Sidhi Mall, Sri Ganganagar, Rajasthan",
        "24x7x365 telephone: +91-701-462-1884, +91-838-490-1718",
        "Official technical support: support@saraswatitechnologies.in",
        "Inquiry form with deployment preference selection and Basis support scope acknowledgment",
      ]}
    />
  )
}
