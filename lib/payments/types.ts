/**
 * What the browser is allowed to know about payment.
 *
 * Client-safe by construction: provider identifiers, display copy and the
 * eligibility rules, and nothing else. No key, no secret, no endpoint. The
 * checkout UI imports this; the server imports it too, so the two cannot drift
 * about what a provider is called.
 */

export const PAYMENT_PROVIDERS = ["razorpay", "paypal", "demo"] as const
export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number]

export interface PaymentProviderPresentation {
  id: PaymentProviderId
  name: string
  /** One line under the name in the payment card. */
  description: string
  /** What the customer will be taken through, in their words. */
  methods: string
  /**
   * The provider's own brand colour, for the wordmark on its card.
   *
   * A colour and the provider's name in type — not a copy of their logo.
   * Shipping a trademark file we were never given a licence for is the kind of
   * detail that is invisible until it is a letter, and a wordmark set in the
   * site's own typeface sits better in this design anyway.
   */
  brandColor: string
  /** Who this provider is for, in one phrase. Shown beside the wordmark. */
  audience: string
}

/** The gateways a customer may be shown. The simulated one is not among them. */
export const CUSTOMER_FACING_PROVIDERS = ["razorpay", "paypal"] as const
export type CustomerFacingProviderId = (typeof CUSTOMER_FACING_PROVIDERS)[number]

export const PROVIDER_PRESENTATION: Record<PaymentProviderId, PaymentProviderPresentation> = {
  razorpay: {
    id: "razorpay",
    name: "Razorpay",
    description: "Pay in Indian rupees by UPI, card, net banking or wallet.",
    methods: "UPI · Cards · Net banking · Wallets",
    brandColor: "#0C2451",
    audience: "For customers in India",
  },
  paypal: {
    id: "paypal",
    name: "PayPal",
    description: "Pay from a PayPal balance or an international card.",
    methods: "PayPal balance · International cards",
    brandColor: "#003087",
    audience: "For customers outside India",
  },
  demo: {
    id: "demo",
    name: "Simulated payment",
    description: "A rehearsal. No payment provider is contacted and no money moves.",
    methods: "Internal testing only",
    brandColor: "#6B7280",
    audience: "Not offered at checkout",
  },
}

export type IneligibilityReason =
  | "not_configured"
  | "domestic_india"
  | "currency_unavailable"
  | "demo_mode"

export interface ProviderAvailability {
  id: PaymentProviderId
  available: boolean
  /** Why not, when unavailable. Shown to nobody; used for the admin view and logs. */
  reason?: IneligibilityReason
  /** Customer-facing explanation, where one is worth showing. */
  note?: string
}
