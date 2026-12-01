import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { AccountNav } from "@/components/account/account-nav"
import { AccountOverview } from "@/components/account/account-overview"

export const metadata: Metadata = {
  title: "Customer Account Portal | Saraswati Technologies",
  description:
    "Manage active SAP server credentials, view system telemetry status, and review provisioning history.",
}

export default function AccountPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <div className="max-w-5xl mx-auto space-y-8">
          <AccountNav />
          <AccountOverview />
        </div>
      </Container>
    </div>
  )
}
