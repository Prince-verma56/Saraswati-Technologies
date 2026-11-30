import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Order History & Tracking",
  description: "Track status and provisioning timelines for SAP server orders.",
}

export default function AccountOrdersPage() {
  return (
    <RoutePlaceholder
      title="Order History & Tracking"
      badge="Account Sub-Route"
      description="Track server provisioning progress, review SLA delivery times, and inspect order invoices."
      targetPhase="Phase 05 (Customer-Facing Commerce & Account UI)"
      highlights={[
        "Order status timeline: Pending -> Provisioning -> Active",
        "Clear SLA status tracking: product-specific 1-2 hours or same-day verification",
        "Prototype UI indicator: mock order records clearly labelled as Demo Data",
      ]}
    />
  )
}
