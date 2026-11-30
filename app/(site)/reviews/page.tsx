import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Client Stories & Verified Reviews",
  description: "Read verified feedback from enterprise leaders using Saraswati Technologies SAP hosting and support.",
}

export default function ReviewsPage() {
  return (
    <RoutePlaceholder
      title="Client Stories & Verified Reviews"
      badge="Customer Proof"
      description="Authentic feedback from enterprise leaders who rely on Saraswati Technologies for mission-critical SAP availability."
      targetPhase="Phase 06 (Secondary Public Pages)"
      highlights={[
        "Source-verified reviewers: Ajay Lalgarhia (Sun Metallics), Faraz Moshin (Enfogen), Gireesh Tophakhane (NoblQ)",
        "Verified company references: Logigogo Consulting, SAPOCOM Technologies, Pax Identity, Tcube.AI, In2IT",
        "Strict verification policy: zero fabricated testimonials or made-up reviewer identities",
      ]}
    />
  )
}
