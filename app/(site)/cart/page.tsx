import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Shopping Cart",
  description: "Review selected SAP server environments and duration options.",
}

export default function CartPage() {
  return (
    <RoutePlaceholder
      title="Shopping Cart"
      badge="Customer Experience"
      description="Review selected SAP server subscriptions, verify duration options, and initiate checkout inquiries."
      targetPhase="Phase 05 (Product Detail & Customer Commerce UI)"
      highlights={[
        "Client-side cart item listing with duration selectors and quantities",
        "Transparent pricing summary (subtotal, support charges explanation, tax status)",
        "Explicit demo mode indicator: frontend prototype only; no real payment transactions",
      ]}
    />
  )
}
