import "server-only"
import type { ResourceVisibility } from "@/lib/downloads/format"
import { currentCustomer } from "../auth/customer-session"
import { getCurrentAdmin } from "../auth/guards"

/**
 * Who may have a resource, decided on the server and nowhere else.
 *
 * ## Why this is one function
 *
 * The rule is applied in three places — the page that lists resources, the
 * route that hands out a package link, and the route that serves a PDF — and
 * three copies of an access rule is two copies that will eventually disagree.
 * Everything that needs to know asks here.
 *
 * ## Why a verified e-mail, and not merely an account
 *
 * "Verified customer" has to mean something. Anyone can type an address into
 * a registration form; only the person who reads that mailbox can follow the
 * link in it. Without that step, `customers` visibility would be no more
 * protection than `public` with an extra click, which is worse than none
 * because it would be believed.
 */

export type EntitlementReason = "public" | "customer" | "admin" | "unauthenticated" | "unverified" | "forbidden"

export interface Entitlement {
  granted: boolean
  reason: EntitlementReason
  /** For the sign-in prompt, so the visitor returns where they were. */
  requiresSignIn: boolean
}

export async function resolveEntitlement(visibility: ResourceVisibility): Promise<Entitlement> {
  if (visibility === "public") return { granted: true, reason: "public", requiresSignIn: false }

  // An administrator can always check what a customer would be served, which
  // is the only way to confirm a restricted guide works before announcing it.
  const admin = await getCurrentAdmin()
  if (admin) return { granted: true, reason: "admin", requiresSignIn: false }

  if (visibility === "internal") return { granted: false, reason: "forbidden", requiresSignIn: false }

  const identity = await currentCustomer()
  if (!identity) return { granted: false, reason: "unauthenticated", requiresSignIn: true }
  if (!identity.customer.emailVerified) return { granted: false, reason: "unverified", requiresSignIn: false }
  return { granted: true, reason: "customer", requiresSignIn: false }
}

/** The sentence a visitor is shown when they are refused. */
export const ENTITLEMENT_MESSAGES: Record<Exclude<EntitlementReason, "public" | "customer" | "admin">, string> = {
  unauthenticated: "This resource is for Saraswati Technologies customers. Sign in to your account to download it.",
  unverified: "Confirm your e-mail address to unlock customer resources. Check your inbox for the verification link.",
  forbidden: "This resource is not available for download.",
}
