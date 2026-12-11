import type { PaymentProviderId } from "./types"

/**
 * Whether a gateway can actually take a payment, and what is missing if not.
 *
 * ## Why this is its own idea
 *
 * "Configured" and "working" are different questions, and conflating them is
 * how a checkout ends up offering a button that takes money and loses the
 * order. A key secret proves somebody typed a credential. It does not prove
 * the gateway accepts it, that a webhook exists, or that the webhook can reach
 * us. Each of those is asked separately here.
 *
 * ## The one rule about evidence
 *
 * A requirement is met because something was *observed*, not because a value
 * is present. The sharpest case: `RAZORPAY_WEBHOOK_SECRET` being set says
 * nothing about whether a webhook was ever registered in the dashboard, or
 * whether the URL in it is reachable. Only a signed callback that actually
 * arrived proves that — so webhook verification is answered from the stored
 * event log, never from configuration.
 *
 * ## What may cross to the browser
 *
 * Everything in this file. There are no values here, only labels, booleans and
 * instructions — by construction, not by filtering. A type that cannot hold a
 * secret cannot leak one.
 */

export type ReadinessState =
  /** Can take a payment now. */
  | "ready"
  /** Something an owner must configure is missing. */
  | "setup_pending"
  /** Configured, but nothing has proved it works yet. */
  | "verification_pending"
  /** Not offered to this buyer at all, whatever the configuration. */
  | "unavailable"

/**
 * `setup` is something an owner provides; `verification` is something that has
 * to be observed. The distinction decides which of the two pending states a
 * provider lands in, which in turn decides what the customer is told.
 */
export type RequirementKind = "setup" | "verification"

export interface ReadinessRequirement {
  id: string
  kind: RequirementKind
  /** What this is, in the owner's words. */
  label: string
  met: boolean
  /** Why it matters, or what to do about it. Never a value. */
  detail: string
}

export interface ProviderReadiness {
  id: PaymentProviderId
  state: ReadinessState
  /** True when this buyer's billing country may use this provider at all. */
  eligible: boolean
  /** Shown on the card when the provider is not eligible. */
  ineligibleNote?: string
  requirements: ReadinessRequirement[]
}

export interface PaymentReadinessReport {
  providers: ProviderReadiness[]
  /** Which mode the server is in. A word, never a credential. */
  mode: "demo" | "test" | "live"
}

/**
 * The state a set of requirements adds up to.
 *
 * Setup is checked before verification deliberately: telling somebody their
 * webhook is unverified is useless while the thing that would send the webhook
 * has no credentials.
 */
export function deriveReadinessState(input: {
  eligible: boolean
  requirements: ReadinessRequirement[]
}): ReadinessState {
  if (!input.eligible) return "unavailable"
  if (input.requirements.some((requirement) => requirement.kind === "setup" && !requirement.met)) {
    return "setup_pending"
  }
  if (input.requirements.some((requirement) => requirement.kind === "verification" && !requirement.met)) {
    return "verification_pending"
  }
  return "ready"
}

/** The requirements still outstanding, in the order they must be dealt with. */
export function pendingRequirements(provider: ProviderReadiness): ReadinessRequirement[] {
  const unmet = provider.requirements.filter((requirement) => !requirement.met)
  return [...unmet].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "setup" ? -1 : 1))
}

export function isReady(provider: ProviderReadiness): boolean {
  return provider.state === "ready"
}

export const READINESS_LABELS: Record<ReadinessState, string> = {
  ready: "Ready",
  setup_pending: "Setup pending",
  verification_pending: "Verification pending",
  unavailable: "Not available",
}

/**
 * The sentence a customer sees when they pick a provider that cannot take
 * their money. It says plainly that nothing was charged, because the one thing
 * a person needs to know at that moment is whether they have just paid.
 */
export function pendingHeadline(provider: ProviderReadiness, providerName: string): string {
  if (provider.state === "unavailable") {
    return provider.ineligibleNote ?? `${providerName} is not available for this billing address.`
  }
  if (provider.state === "verification_pending") {
    return `${providerName} is configured but has not been verified yet. No payment has been initiated.`
  }
  return `${providerName} payment setup is not complete yet. No payment has been initiated.`
}
