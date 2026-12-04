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
