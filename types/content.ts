export interface NavigationLink {
  title: string
  href: string
  description?: string
  badge?: string
  isExternal?: boolean
}

export interface NavigationSection {
  title: string
  links: NavigationLink[]
}

export interface VerifiedCustomerProof {
  id: string
  authorName: string
  authorRole: string
  organization: string
  location?: string
  quote: string
  verifiedSource: boolean
}

export interface TechnologyMark {
  name: string
  category: 'cloud-infrastructure' | 'certified-partner' | 'supported-os'
  description?: string
  verificationStatus: 'verified-technology-used' | 'certified-partnership' | 'needs-confirmation'
}
