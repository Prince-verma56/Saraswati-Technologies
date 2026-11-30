import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Customer Account Portal",
  description: "Customer portal prototype for managing server access, orders, and saved systems.",
}

export default function AccountPage() {
  return (
    <RoutePlaceholder
      title="Customer Account Portal"
      badge="Account Shell"
      description="Access your active SAP server credentials, view provisioning status, and manage saved systems."
      targetPhase="Phase 05 (Customer-Facing Commerce & Account UI)"
      highlights={[
        "Account dashboard with active deployment status",
        "Direct navigation to saved Favorites and past Orders",
        "Demo disclaimer: UI prototype only; real authentication deferred to backend programme",
      ]}
    />
  )
}
