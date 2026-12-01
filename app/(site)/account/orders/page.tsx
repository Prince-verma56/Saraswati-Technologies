import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { AccountNav } from "@/components/account/account-nav"
import { AccountOrders } from "@/components/account/account-orders"

export const metadata: Metadata = {
  title: "Orders & Provisioned Systems | Customer Account Portal",
  description: "Review active SAP server configurations, contract durations, and download GST proforma invoices.",
}

export default function AccountOrdersPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <div className="max-w-5xl mx-auto space-y-8">
          <AccountNav />
          <AccountOrders />
        </div>
      </Container>
    </div>
  )
}
