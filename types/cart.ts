export interface CartItem {
  /** Unique line ID combining productId, duration, and deployment */
  id: string
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  durationMonths: number
  unitPrice?: number
  currency: string
  quantity: number
  deliveryEstimate?: string
  image?: string
  category?: string
  pricingModel?: "quote" | "fixed" | "subscription"
}

export interface CartState {
  items: CartItem[]
  totalCount: number
  subtotal?: number
  isDemoNoticeShown: boolean
}
