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
}

export const PROVIDER_PRESENTATION: Record<PaymentProviderId, PaymentProviderPresentation> = {
  razorpay: {
    id: "razorpay",
    name: "Razorpay",
    description: "Pay in Indian rupees by UPI, card, net banking or wallet.",
    methods: "UPI · Cards · Net banking · Wallets",
  },
  paypal: {
    id: "paypal",
    name: "PayPal",
    description: "Pay from a PayPal balance or an international card.",
    methods: "PayPal balance · International cards",
  },
  demo: {
    id: "demo",
    name: "Simulated payment",
    description: "A rehearsal. No payment provider is contacted and no money moves.",
    methods: "Demo mode only",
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
