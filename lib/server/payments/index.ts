import "server-only"
import { isProviderAllowed, providerAvailability } from "@/lib/payments/eligibility"
import type { PaymentProviderId, ProviderAvailability } from "@/lib/payments/types"
import { usesRealGateway } from "../env"
import { configuredProviders } from "./config"
import { DemoPaymentProvider, type SimulatedOutcome } from "./demo"
import { PayPalProvider } from "./paypal"
import { PaymentProviderError, type PaymentProvider } from "./provider"
import { RazorpayProvider } from "./razorpay"

/**
 * The only way to get hold of a payment provider.
 *
 * Two guarantees live here, and nowhere else needs to repeat them:
 *
 *  1. **Demo mode cannot reach a real gateway.** Unless both live switches are
 *     thrown, every request is served the simulated provider — so a
 *     misconfigured call site, a stray test or a crafted request cannot put a
 *     charge through Razorpay or PayPal.
 *  2. **A buyer only gets a provider they are eligible for.** The same
 *     eligibility rules the checkout renders from are re-applied here, on the
 *     server, against the billing country stored on the order. The browser's
 *     choice is an opinion; this is the decision.
 */

export { PaymentProviderError } from "./provider"
export type { CaptureResult, PaymentIntent, WebhookResult, OrderForPayment } from "./provider"

export function paymentProviderFor(
  id: PaymentProviderId,
  options: { simulate?: SimulatedOutcome } = {}
): PaymentProvider {
  // The gate. With no gateway configured for this mode there is exactly one
  // provider, whatever was asked for.
  if (!usesRealGateway()) return new DemoPaymentProvider(options.simulate)

  switch (id) {
    case "razorpay":
      return new RazorpayProvider()
    case "paypal":
      return new PayPalProvider()
    case "demo":
      throw new PaymentProviderError(
        "The simulated provider cannot be used once a real gateway is configured.",
        "demo_in_live"
      )
    default:
      throw new PaymentProviderError(`Unknown payment provider.`, "unknown_provider")
  }
}

/**
 * Resolves the provider for an order, refusing anything the buyer is not
 * eligible for. This is the function every route should call.
 */
export function resolveProviderForOrder(
  requested: PaymentProviderId,
  order: { billingCountryCode: string },
  options: { simulate?: SimulatedOutcome } = {}
): PaymentProvider {
  const eligibility = {
    billingCountryCode: order.billingCountryCode,
    configured: configuredProviders(),
    demoMode: !usesRealGateway(),
  }
  if (!isProviderAllowed(requested, eligibility)) {
    const reason = providerAvailability(eligibility).find((entry) => entry.id === requested)
    throw new PaymentProviderError(
      reason?.note ?? "That payment method is not available for this billing address.",
      reason?.reason ?? "not_available"
    )
  }
  return paymentProviderFor(requested, options)
}

/** What the checkout may offer this buyer. Safe to send to the browser. */
export function availabilityForCountry(billingCountryCode: string): ProviderAvailability[] {
  return providerAvailability({
    billingCountryCode,
    configured: configuredProviders(),
    demoMode: !usesRealGateway(),
  })
}
