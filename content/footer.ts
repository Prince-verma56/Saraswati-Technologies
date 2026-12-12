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
      { title: "SAP Cloud Hosting", href: "/solutions#cloud-hosting" },
      { title: "On-Premises Dedicated", href: "/solutions#on-premises-servers" },
      { title: "Remote Server Access", href: "/solutions#remote-server-access" },
      { title: "Backup & Recovery", href: "/solutions#backup-dr" },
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
      { title: "24x7 System Telemetry", href: "/services#monitoring-telemetry" },
      { title: "Basis Administration", href: "/services#basis-administration" },
      { title: "Landscape Migration", href: "/services#landscape-migration" },
      { title: "HANA DB Administration", href: "/services#hana-administration" },
      { title: "Software & Downloads", href: "/downloads" },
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
