export interface CartItem {
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  durationMonths?: number
  unitPrice?: number
  currency: string
  quantity: number
  deliveryEstimate?: string
}

export interface CartState {
  items: CartItem[]
  totalCount: number
  subtotal?: number
  isDemoNoticeShown: boolean
}
