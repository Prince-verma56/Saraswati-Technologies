export type DeploymentType = 'cloud' | 'on-premises' | 'partner-edition' | 'unclassified'

export interface ProductPrice {
  amount?: number
  currency: 'INR' | 'USD'
  isGstIncluded: boolean
  billingBasis?: string // e.g. "per month", "per year"
  verifiedAt?: string
}

export interface ProductDurationOption {
  months: number
  label: string
  discountPercentage?: number
}

export interface Product {
  id: string
  slug: string
  legacySlug?: string
  legacyId?: string
  title: string
  subtitle: string
  deploymentType: DeploymentType
  deploymentLabel: string
  shortDescription: string
  fullDescription?: string
  features: string[]
  specifications?: Record<string, string>
  price?: ProductPrice
  durationOptions?: ProductDurationOption[]
  deliveryEstimate?: string // e.g. "Today", "1-2 hours", product-specific only
  availabilityStatus?: 'available' | 'request-pricing' | 'consultation-required'
  isFeatured?: boolean
  image?: string | null
  thumbnailUrl?: string
  legacyCategoryCode?: string
}

export interface ProductFilterState {
  query?: string
  deployment?: DeploymentType | 'all'
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'
  page?: number
}

export interface ProductSearchResult {
  items: Product[]
  totalMatches: number
  availableDeployments: { type: DeploymentType | 'all'; label: string; count: number }[]
}
