import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Checkout",
  description: "Checkout and provisioning request for selected SAP server environments.",
}

export default function CheckoutPage() {
  return (
    <RoutePlaceholder
      title="Checkout & Provisioning"
      badge="Commerce Prototype"
      description="Enter contact details and delivery preferences for SAP remote server provisioning."
      targetPhase="Phase 05 (Product Detail & Customer Commerce UI)"
      highlights={[
        "Customer details & GST validation for corporate billing",
        "Product-specific SLA delivery agreement before confirmation",
        "Frontend prototype only: actual payment gateway integration is deferred to backend phase",
      ]}
    />
  )
}
