import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { CartView } from "@/components/cart/cart-view"

export const metadata: Metadata = {
  title: "Shopping Bag & System Configuration | Saraswati Technologies",
  description:
    "Review your configured SAP cloud and on-premises server environments, adjust tenure durations, and request formal quotations.",
}

export default function CartPage() {
  return (
    <div className="w-full py-10 sm:py-14 bg-background">
      <Container>
        <CartView />
      </Container>
    </div>
  )
}
