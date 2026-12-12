import "server-only"
import type { RateLimitRule } from "./rate-limit"

/**
 * Every rate-limit policy in one place, so limits are reviewed together rather
 * than discovered one call site at a time. Services import a named policy
 * instead of writing literals inline.
 *
 * Choosing a policy:
 * - `limit`         attempts allowed inside the window
 * - `windowSeconds` length of the fixed counting window
 * - `blockSeconds`  how long the key stays blocked once the limit is passed
 *
 * Admin authentication is deliberately far stricter than public browsing, and
 * credential endpoints are stricter again than ordinary writes.
 */
export const RATE_LIMIT_POLICIES = {
  /** Admin sign-in: every attempt from one address. */
  adminLoginIp: { limit: 30, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  /** Admin sign-in: failures for one account from one address. */
  adminLoginAccountFromIp: { limit: 5, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  /** Admin sign-in: failures for one account from anywhere (distributed guessing). */
  adminLoginAccount: { limit: 50, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },

  /** First-run setup token redemption. */
  adminSetup: { limit: 10, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },

  /** Account recovery requests from one address. */
  recoveryIp: { limit: 10, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },
  /** Account recovery requests for one account. */
  recoveryAccount: { limit: 3, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },

  /** Password change by a signed-in administrator. */
  passwordChange: { limit: 5, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },

  /** Public contact form and quotation requests. */
  publicEnquiry: { limit: 5, windowSeconds: 10 * 60, blockSeconds: 30 * 60 },

  // ── Customer accounts ───────────────────────────────────────────────────
  /** Customer registration from one address: stops bulk account creation. */
  customerRegister: { limit: 5, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },
  /** Customer sign-in attempts from one address. */
  customerLoginIp: { limit: 30, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  /** Failures for one customer account from one address. */
  customerLoginAccount: { limit: 8, windowSeconds: 15 * 60, blockSeconds: 15 * 60 },
  /**
   * Verification e-mails for one address.
   *
   * Tight because the resend form is an e-mail cannon pointed at whoever is
   * named: without a limit, anyone can have us deliver a stranger hundreds of
   * messages, and our sending reputation pays for it.
   */
  customerVerifyResend: { limit: 3, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },
  /** Password-reset requests for one address. */
  customerResetRequest: { limit: 3, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },
  /** Reset submissions from one address: stops token guessing. */
  customerResetSubmit: { limit: 10, windowSeconds: 60 * 60, blockSeconds: 60 * 60 },

  /**
   * Coupon code attempts from one address. Deliberately tight: without a limit
   * the apply box is a free oracle for guessing codes.
   */
  couponAttempt: { limit: 20, windowSeconds: 10 * 60, blockSeconds: 20 * 60 },

  /**
   * Analytics beacons from one address.
   *
   * Generous, because this is ordinary traffic: a visitor reading the homepage
   * sends a batch every few seconds, and several people behind one office
   * address share it. The limit exists to stop a flood filling the events
   * table, not to police normal reading — so the block is short, and a
   * limited beacon is simply lost rather than retried.
   */
  analyticsIngest: { limit: 240, windowSeconds: 5 * 60, blockSeconds: 5 * 60 },
} as const satisfies Record<string, RateLimitRule>

export type RateLimitPolicyName = keyof typeof RATE_LIMIT_POLICIES

/**
 * Seconds a client should wait before retrying, for a `Retry-After` header.
 * Always at least 1, because `Retry-After: 0` invites an immediate retry.
 */
export function retryAfterHeader(retryAfterSeconds: number): string {
  return String(Math.max(1, Math.ceil(retryAfterSeconds)))
}
