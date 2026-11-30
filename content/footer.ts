export interface FooterLink {
  title: string
  href: string
  badge?: string
}

export interface FooterSection {
  title: string
  links: FooterLink[]
}

export const COMPANY_CONTACT_DETAILS = {
  name: "Saraswati Technologies",
  descriptor: "SAP Hosting & Cloud Managed Services",
  foundedYear: "2015",
  address: "RV-2, Ridhi Sidhi Enclave, Phase 1, Behind Ridhi Sidhi Mall, Sri Ganganagar, Rajasthan 335001",
  timings: "24X7X365 Operations",
  phones: ["+91-701-462-1884", "+91-838-490-1718"],
  email: "support@saraswatitechnologies.in",
  socialLinks: [
    { label: "LinkedIn", href: "https://www.linkedin.com/company/saraswati-technologies" },
    { label: "YouTube", href: "https://www.youtube.com/@saraswatitechnologies" },
    { label: "X (Twitter)", href: "https://x.com/saraswatitech" },
  ],
} as const

export const FOOTER_SECTIONS: FooterSection[] = [
  {
    title: "Solutions",
    links: [
      { title: "SAP Hosting", href: "/solutions#sap-hosting" },
      { title: "Managed Services", href: "/solutions#managed-services" },
      { title: "Remote Access", href: "/solutions#remote-access" },
      { title: "Backup & Recovery", href: "/solutions#backup-recovery" },
    ],
  },
  {
    title: "Products",
    links: [
      { title: "Browse All Products", href: "/products" },
      { title: "Cloud Servers", href: "/products/category/cloud-servers" },
      { title: "On-Premises Servers", href: "/products/category/on-premises-servers" },
    ],
  },
  {
    title: "Services",
    links: [
      { title: "Infrastructure Hosting", href: "/services#hosting" },
      { title: "System Monitoring 24x7", href: "/services#system-monitoring" },
      { title: "Implementation & Upgrades", href: "/services#implementation-support" },
      { title: "Basis Technical Support", href: "/services#basis-support" },
    ],
  },
  {
    title: "Company",
    links: [
      { title: "About Us", href: "/about" },
      { title: "Client Stories & Reviews", href: "/reviews" },
      { title: "Contact Us", href: "/contact" },
      { title: "Account Portal", href: "/account" },
    ],
  },
  {
    title: "Policies & Legal",
    links: [
      { title: "Privacy Policy", href: "/policies/privacy-policy" },
      { title: "Terms & Conditions", href: "/policies/terms-and-conditions" },
      { title: "Service Disclaimer", href: "/policies/disclaimer" },
      { title: "Delivery Policy", href: "/policies/delivery-policy" },
      { title: "Cancellation & Refund", href: "/policies/refund-policy" },
    ],
  },
]
