import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Container } from "@/components/layout/container"
import { OrderView } from "@/components/checkout/order-view"
import { readOrderByToken } from "@/lib/server/services/order-service"

/**
 * A customer's view of their own order.
 *
 * Reached by the access token in their confirmation e-mail. There is no
 * account to sign into — checkout is guest-only — so the token both identifies
 * the order and authorises reading it. It is 32 random characters and is
 * never indexed: the page is explicitly `noindex`, and the token must not end
 * up in a search result or a referrer.
 */
export const metadata: Metadata = {
  title: "Your order | Saraswati Technologies",
  robots: { index: false, follow: false },
}

/**
 * Blocking, never prerendered. The page is a live read of one order keyed by a
 * secret token: there is nothing to cache and nothing that could be rendered
 * ahead of the request. (`dynamic = "force-dynamic"` is not available with
 * cacheComponents; `instant = false` is its replacement, as the rest of the
 * site's token and slug routes already use.)
 */
export const instant = false

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ return?: string; cancelled?: string }>
}) {
  const { token } = await params
  const query = await searchParams

  const found = await readOrderByToken(token)
  if (!found) notFound()

  const { order, items, payment } = found
  const snapshot = order.pricingSnapshot as {
    tax?: { lines?: { label: string; ratePercent: number; amount: number }[] }
  }

  return (
    <div className="w-full bg-background py-10 sm:py-14">
      <Container>
        <OrderView
          token={token}
          returningFromGateway={query.return === "1"}
          cancelled={query.cancelled === "1"}
          order={{
            orderNumber: order.orderNumber,
            status: order.status,
            mode: order.mode,
            placedAt: order.placedAt?.toISOString() ?? order.createdAt.toISOString(),
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            billingLines: [
              order.company,
              order.billingAddress,
              [order.billingCity, order.billingPostalCode].filter(Boolean).join(" "),
              [order.billingState, order.billingCountry].filter(Boolean).join(", "),
            ].filter((line) => line.trim() !== ""),
            subtotalAmount: order.subtotalAmount,
            discountAmount: order.discountAmount,
            couponCode: order.couponCode,
            taxableAmount: order.taxableAmount,
            taxLines: snapshot?.tax?.lines ?? [],
            totalAmount: order.totalAmount,
            paymentCurrency: order.paymentCurrency,
            paymentAmountMinor: order.paymentAmountMinor,
            paymentProvider: order.paymentProvider,
            paymentReference: payment?.providerPaymentId ?? "",
            paymentStatus: payment?.status ?? "created",
          }}
          items={items.map((item) => {
            const configuration = item.configuration as { image?: string; category?: string }
            return {
              title: item.productTitle,
              category: [item.deployment, configuration.category].filter(Boolean).join(" · "),
              image: configuration.image ?? "",
              durationLabel: item.durationLabel,
              userLabel: item.userLabel,
              instances: item.instanceQuantity,
              lineTotal: item.lineSubtotal - item.lineDiscount,
            }
          })}
        />
      </Container>
    </div>
  )
}
