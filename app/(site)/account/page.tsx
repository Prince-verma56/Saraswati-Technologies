import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Container } from "@/components/layout/container"
import { AccountDashboard } from "@/components/account/account-dashboard"
import { currentCustomer } from "@/lib/server/auth/customer-session"
import { readCustomerOrders } from "@/lib/server/services/customer-service"

export const metadata: Metadata = {
  title: "Your account | Saraswati Technologies",
  description: "Your orders, invoices and account details.",
  robots: { index: false, follow: false },
}

export const instant = false

/**
 * The customer's account.
 *
 * Authorisation happens here, on the server, before anything is read: the
 * session decides whose orders are fetched, and the page never accepts an
 * identifier from the request. A signed-out visitor is sent to sign in with
 * `next` set, so they land back here rather than on the home page.
 */
export default async function AccountPage() {
  const identity = await currentCustomer()
  if (!identity) redirect("/sign-in?next=%2Faccount")

  const orders = await readCustomerOrders(identity.customer.id)

  return (
    <div className="w-full bg-background py-10 sm:py-14">
      <Container>
        <AccountDashboard
          customer={{
            name: identity.customer.name,
            email: identity.customer.email,
            phone: identity.customer.phone,
            company: identity.customer.company,
            emailVerified: identity.customer.emailVerified,
            memberSince: identity.customer.createdAt.toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            }),
          }}
          orders={orders.map((order) => ({
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            mode: order.mode,
            totalAmount: order.totalAmount,
            placedAt: order.placedAt?.toISOString() ?? null,
            accessToken: order.accessToken,
          }))}
        />
      </Container>
    </div>
  )
}
