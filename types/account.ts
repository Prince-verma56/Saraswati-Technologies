export type OrderStatus = 'pending' | 'processing' | 'active' | 'completed' | 'cancelled'

export interface CustomerProfile {
  id: string
  fullName: string
  email: string
  phone: string
  companyName?: string
  gstNumber?: string
  address?: {
    line1: string
    line2?: string
    city: string
    state: string
    pincode: string
    country: string
  }
}

export interface OrderItem {
  productId: string
  productTitle: string
  deploymentLabel: string
  durationMonths?: number
  unitPrice?: number
  quantity: number
}

export interface Order {
  id: string
  orderNumber: string
  createdAt: string
  status: OrderStatus
  items: OrderItem[]
  totalAmount?: number
  currency: string
  fulfilmentNote?: string
}

export interface FavoriteItem {
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  addedAt: string
}
