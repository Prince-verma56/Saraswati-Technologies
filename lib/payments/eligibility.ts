import { PAYMENT_PROVIDERS, type IneligibilityReason, type PaymentProviderId, type ProviderAvailability } from "./types"

/**
 * Which gateway a given buyer may use.
 *
 * ## The rule that matters
 *
 * **An India-based PayPal merchant cannot accept a domestic Indian payment.**
 * PayPal withdrew domestic personal and commercial payments within India; an
 * Indian merchant account may only receive cross-border payments. So a buyer
 * with an Indian billing address is never offered PayPal, however the account
 * is configured — not hidden out of preference, but because the payment would
 * be refused and the customer would be left believing they had paid.
 *
 * Razorpay is the opposite case: it settles to an Indian account in INR, which
 * is exactly the domestic transaction PayPal cannot take.
 *
 * ## What this function does not know
 *
 * It cannot tell whether the merchant's own PayPal account is approved for a
 * given country or currency — only PayPal knows that, and only at the moment
 * of the call. This narrows the offer to what is plausibly payable; the
 * provider's own refusal is still handled as a failure the customer sees
 * honestly rather than as a payment that silently disappears.
 */

export const INDIA = "IN"

export interface EligibilityInput {
  /** ISO-3166 alpha-2, from the billing address. */
  billingCountryCode: string
  /** Which providers hold complete credentials. Decided on the server. */
  configured: Partial<Record<PaymentProviderId, boolean>>
  /** True while payments are simulated: only the demo provider may be used. */
  demoMode: boolean
}

export function providerAvailability(input: EligibilityInput): ProviderAvailability[] {
  const country = input.billingCountryCode.trim().toUpperCase()
  const isIndian = country === INDIA

  return PAYMENT_PROVIDERS.map<ProviderAvailability>((id) => {
    if (input.demoMode) {
      return id === "demo"
        ? { id, available: true }
        : { id, available: false, reason: "demo_mode" satisfies IneligibilityReason }
    }

    if (id === "demo") return { id, available: false, reason: "demo_mode" }

    if (!input.configured[id]) return { id, available: false, reason: "not_configured" }

    if (id === "paypal" && isIndian) {
      return {
        id,
        available: false,
        reason: "domestic_india",
        note: "PayPal cannot be used for payments within India. Pay by UPI, card or net banking instead.",
      }
    }

    if (id === "razorpay" && !isIndian) {
      return {
        id,
        available: false,
        reason: "currency_unavailable",
        note: "This gateway settles Indian rupee payments. Use PayPal for an international card.",
      }
    }

    return { id, available: true }
  })
}

/** The providers a buyer may actually choose, in the order to show them. */
export function availableProviders(input: EligibilityInput): PaymentProviderId[] {
  return providerAvailability(input)
    .filter((entry) => entry.available)
    .map((entry) => entry.id)
}

/** True when this buyer may use this provider. The server re-checks with this. */
export function isProviderAllowed(provider: PaymentProviderId, input: EligibilityInput): boolean {
  return availableProviders(input).includes(provider)
}
