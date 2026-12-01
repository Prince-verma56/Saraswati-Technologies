export interface NavSubItem {
  title: string
  href: string
  description: string
  badge?: string
}

export interface NavItem {
  title: string
  href: string
  children?: NavSubItem[]
}

export const MAIN_NAVIGATION: NavItem[] = [
  {
    title: "Home",
    href: "/",
  },
  {
    title: "Solutions",
    href: "/solutions",
    children: [
      {
        title: "SAP Cloud Hosting",
        href: "/solutions#cloud-hosting",
        description: "Enterprise-grade cloud infrastructure engineered for memory-intensive SAP HANA workloads.",
      },
      {
        title: "Managed Basis Services",
        href: "/solutions#managed-basis",
        description: "Comprehensive Basis administration, proactive patch management, and 24x7 system monitoring.",
      },
      {
        title: "Remote Server Access",
        href: "/solutions#remote-server-access",
        description: "High-speed, SSL-secured remote server access with same-day and 1-2 hour provisioning.",
      },
      {
        title: "Backup & Disaster Recovery",
        href: "/solutions#backup-dr",
        description: "Automated daily backup routines and disaster recovery ensuring maximum data integrity.",
      },
    ],
  },
  {
    title: "Products",
    href: "/products",
    children: [
      {
        title: "Browse All Products",
        href: "/products",
        description: "Search and filter the complete catalogue of 50+ SAP server environments.",
        badge: "50+ Systems",
      },
      {
        title: "Cloud Servers",
        href: "/products/category/cloud-servers",
        description: "SAP Cloud Server instances for remote access, certification, and training environments.",
      },
      {
        title: "On-Premises Servers",
        href: "/products/category/on-premises-servers",
        description: "Dedicated on-premises SAP servers configured with robust Basis support.",
      },
    ],
  },
  {
    title: "Services",
    href: "/services",
    children: [
      {
        title: "24x7 System Telemetry",
        href: "/services#monitoring-telemetry",
        description: "Continuous technical Basis telemetry, memory monitoring, and automated alerting.",
      },
      {
        title: "Core Basis Administration",
        href: "/services#basis-administration",
        description: "Proactive patch management, user administration, and kernel maintenance.",
      },
      {
        title: "Landscape Migration",
        href: "/services#landscape-migration",
        description: "Hands-on SAP Basis implementation, system upgrades, and cloud onboarding.",
      },
    ],
  },
  {
    title: "About",
    href: "/about",
  },
]

export const HEADER_ACTIONS = {
  search: {
    title: "Search Products",
    href: "/search",
  },
  account: {
    title: "My Account",
    href: "/account",
  },
  cart: {
    title: "Cart",
    href: "/cart",
  },
  quote: {
    title: "Get a Quote",
    href: "/contact",
  },
} as const
