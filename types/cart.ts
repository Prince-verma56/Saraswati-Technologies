/**
 * A subscription line's chosen terms. Only the customer's choices are stored —
 * never an amount. Every figure is resolved from `product_pricing`, on the
 * server before anything is saved, so a stale bag can never carry a stale price.
 */
export interface CartSubscription {
  months: number
  /** Authorized users (named entitlements), not simultaneous sessions. */
  users: number
  /** Upper-case code the customer applied; revalidated on every read. */
  couponCode?: string
}

export interface CartItem {
  /** Unique line ID combining productId, configuration and deployment. */
  id: string
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  /**
   * The verified configuration option chosen for this line, worded exactly as
   * the business publishes it (e.g. "3 Month · 1 User"). Empty when the product
   * publishes a single configuration.
   */
  variantLabel?: string
  /**
   * Legacy field kept so bags saved by earlier versions still load. Durations
   * are no longer invented: only a published configuration carries one.
   */
  durationMonths?: number
  /**
   * Set only for a product the business sells by duration × authorized users.
   * When present, `quantity` stays 1: the subscription's own user count is the
   * multiplier, and a second "instance" of a subscription means nothing.
   */
  subscription?: CartSubscription
  currency: string
  quantity: number
  deliveryEstimate?: string
  image?: string
  category?: string
}

export interface CartState {
  items: CartItem[]
  totalCount: number
  subtotal?: number
  isDemoNoticeShown: boolean
}
