"use client"

import * as React from "react"
import { quoteSubscriptionAction, type SubscriptionQuoteResult } from "@/app/(site)/_actions/subscription"
import { computeSubscriptionQuote, type SubscriptionConfig, type SubscriptionQuote } from "@/lib/pricing/subscription"

export interface SubscriptionQuoteState {
  /** The figure to show. Optimistic while the server answer is in flight. */
  quote: SubscriptionQuote | null
  couponError: string | null
  couponApplied: boolean
  couponDescription: string
  /** True while the server is re-pricing; the shown figure is provisional. */
  pending: boolean
  /** True once the server has confirmed the shown figure. */
  confirmed: boolean
}

/**
 * Keeps a subscription total in step with the controls.
 *
 * The local calculation is shown immediately so the segmented control feels
 * instant, then the server's own answer replaces it — the same function runs
 * in both places, so the number does not jump unless the browser was wrong, in
 * which case the server wins. Nothing the browser computes is ever submitted.
 */
export function useSubscriptionQuote(input: {
  productSlug: string
  config: SubscriptionConfig
  months: number
  users: number
  couponCode: string | null
  taxRatePercent: number | null
  taxInclusive: boolean
}): SubscriptionQuoteState {
  const { productSlug, config, months, users, couponCode, taxRatePercent, taxInclusive } = input

  const optimistic = React.useMemo(
    () => computeSubscriptionQuote({ config, months, users, coupon: null, taxRatePercent, taxInclusive }),
    [config, months, users, taxRatePercent, taxInclusive]
  )

  /**
   * The last answer, tagged with the choices it was computed for. Keeping the
   * key beside the result means "is this still loading?" is derived by
   * comparison rather than tracked in a second piece of state that an effect
   * would have to set synchronously.
   */
  const [answer, setAnswer] = React.useState<{ key: string; result: SubscriptionQuoteResult } | null>(null)

  // One key for everything the price depends on, so a repeat render with the
  // same choices does not re-ask the server.
  const key = `${productSlug}|${months}|${users}|${couponCode ?? ""}`

  React.useEffect(() => {
    let cancelled = false
    void quoteSubscriptionAction({ productSlug, months, users, ...(couponCode ? { couponCode } : {}) }).then((result) => {
      if (!cancelled) setAnswer({ key, result })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const fresh = answer?.key === key ? answer.result : null
  const pending = fresh === null

  return {
    quote: fresh?.quote ?? optimistic,
    couponError: fresh?.couponError ?? null,
    couponApplied: Boolean(fresh?.coupon) && (fresh?.quote?.couponDiscount ?? 0) > 0,
    couponDescription: fresh?.coupon?.description ?? "",
    pending,
    confirmed: Boolean(fresh?.quote),
  }
}
