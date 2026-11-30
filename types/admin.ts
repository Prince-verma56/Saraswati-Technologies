import { DeploymentType } from "./product"

export type QuoteStatus = 'new' | 'contacted' | 'in-discussion' | 'closed'

export interface QuoteRequest {
  id: string
  fullName: string
  email: string
  phone: string
  organizationName: string
  preferredDeployment: DeploymentType | 'not-sure'
  message: string
  status: QuoteStatus
  createdAt: string
}

export interface AdminProductFormInput {
  title: string
  slug: string
  deploymentType: DeploymentType
  deploymentLabel: string
  shortDescription: string
  fullDescription: string
  featuresText: string
  priceAmount?: number
  currency: 'INR' | 'USD'
  isGstIncluded: boolean
  billingBasis: string
  deliveryEstimate: string
  isFeatured: boolean
  availabilityStatus: 'available' | 'request-pricing' | 'consultation-required'
}

export interface AdminOverviewMetrics {
  totalActiveDeployments: number
  openEnquiriesCount: number
  pendingOrdersCount: number
  isDemoData: true
}
