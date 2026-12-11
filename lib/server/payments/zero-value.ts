import "server-only"
import { getEnv } from "../env"

/**
 * Orders with nothing to pay.
 *
 * ## Why this is its own path rather than a special case
 *
 * A gateway cannot process zero. Razorpay's Orders API refuses anything under
 * ₹1.00, and PayPal will not take a zero-value order either. Sending one and
 * handling the rejection would mean a customer watching a payment fail for an
 * order that was never going to cost them anything — so the decision is made
 * before any provider is chosen, and no provider is chosen at all.
 *
 * ## What a zero-value order is not
 *
 * It is not paid. No money was received, so it is never marked `paid`, never
 * given a fabricated transaction reference, and never issued a document from
 * the statutory invoice series. It gets `confirmed`, `not_required`, and a
 * watermarked summary. Anything else would put a rehearsal into the revenue
 * figures, and that error is very hard to find later.
 *
 * ## Why it ignores the live-payment switch
 *
 * The switch guards money. A zero-value order moves none, so blocking it when
 * live payments are off would make the safest possible order the hardest one
 * to place — and testing the order pipeline is exactly what it is for.
 */

/**
 * Who may buy a product marked as a demo article.
 *
 * Read from `process.env` first and the validated snapshot second, because
 * `getEnv()` caches its parse on first use. An allowlist that only took effect
 * after a restart would be the kind of control people work around rather than
 * use — and the safe direction here is for a change to apply immediately.
 */
export function demoProductAllowlist(): string[] {
  return (process.env.DEMO_PRODUCT_ALLOWLIST ?? getEnv().DEMO_PRODUCT_ALLOWLIST ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
}

export interface DemoPurchaseDecision {
  allowed: boolean
  reason?: string
}

/**
 * Whether this buyer may order a demo article.
 *
 * An empty allowlist refuses everybody rather than allowing everybody. The
 * failure mode of the other default is a test product on sale to the public,
 * which is worse than an administrator having to add their own address once.
 */
export function mayPurchaseDemoProduct(email: string): DemoPurchaseDecision {
  const allowed = demoProductAllowlist()
  if (allowed.length === 0) {
    return {
      allowed: false,
      reason:
        "Demo products are not available for purchase. An administrator must add testing addresses to " +
        "DEMO_PRODUCT_ALLOWLIST before this product can be ordered.",
    }
  }
  if (!allowed.includes(email.trim().toLowerCase())) {
    return { allowed: false, reason: "This product is restricted to internal testing accounts." }
  }
  return { allowed: true }
}

export interface AmountCheck {
  ok: boolean
  /** True when the total is exactly zero and the zero-value path applies. */
  zeroValue: boolean
  reason?: string
}

/**
 * Decides what a computed total means, before anything is created.
 *
 * Rejects negative and non-finite totals outright: those are not orders, they
 * are arithmetic that has gone wrong somewhere upstream, and a negative charge
 * is a refund nobody authorised.
 */
export function classifyTotal(total: number): AmountCheck {
  if (!Number.isFinite(total)) {
    return { ok: false, zeroValue: false, reason: "The order total could not be computed." }
  }
  if (total < 0) {
    return { ok: false, zeroValue: false, reason: "An order total cannot be negative." }
  }
  if (total === 0) return { ok: true, zeroValue: true }

  // Razorpay will not create an order below ₹1.00, and a sub-rupee total is
  // almost always a pricing fault rather than an intended price.
  if (total < 1) {
    return {
      ok: false,
      zeroValue: false,
      reason: "This order total is below the minimum a payment provider will accept. Please contact us to complete it.",
    }
  }
  return { ok: true, zeroValue: false }
}

/**
 * Which of these products are demo articles.
 *
 * Used by the checkout quote so the page can tell a fully-priced bag that
 * costs nothing (a demo order, which completes) from an unpriced one (a
 * quotation request, which does not). Both show a total of zero, and treating
 * them alike would either hide the demo order or turn every quotation into
 * one.
 */
export async function readDemoSlugs(slugs: string[]): Promise<string[]> {
  const wanted = [...new Set(slugs.filter(Boolean))]
  if (wanted.length === 0) return []
  const { getDb } = await import("../db/client")
  const { products } = await import("../db/schema")
  const { and, eq, inArray } = await import("drizzle-orm")
  const rows = await getDb()
    .select({ slug: products.slug })
    .from(products)
    .where(and(inArray(products.slug, wanted), eq(products.isDemo, true)))
  return rows.map((row) => row.slug)
}
