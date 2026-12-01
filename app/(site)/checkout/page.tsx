import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { CheckoutView } from "@/components/checkout/checkout-view"

export const metadata: Metadata = {
  title: "Checkout & Provisioning Scoping | Saraswati Technologies",
  description:
    "Submit your technical SAP server specifications and sizing requirements for rapid 24–48 hour provisioning handover.",
}

export default function CheckoutPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <CheckoutView />
      </Container>
    </div>
  )
}
