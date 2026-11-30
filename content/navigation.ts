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
        title: "SAP Hosting",
        href: "/solutions#sap-hosting",
        description: "Enterprise-grade cloud infrastructure engineered for memory-intensive SAP HANA workloads.",
      },
      {
        title: "Managed Services",
        href: "/solutions#managed-services",
        description: "Comprehensive Basis administration, proactive patch management, and 24x7 system monitoring.",
      },
      {
        title: "Remote Access",
        href: "/solutions#remote-access",
        description: "High-speed, SSL-secured remote server access with same-day and 1-2 hour provisioning.",
      },
      {
        title: "Backup & Recovery",
        href: "/solutions#backup-recovery",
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
        title: "Hosting & Infrastructure",
        href: "/services#hosting",
        description: "High-availability SAP hosting tailored to your specific user seats and performance needs.",
      },
      {
        title: "System Monitoring",
        href: "/services#system-monitoring",
        description: "24x7x365 technical Basis telemetry, memory monitoring, and automated alerting.",
      },
      {
        title: "Implementation & Support",
        href: "/services#implementation-support",
        description: "Hands-on SAP Basis implementation, system upgrades, database migrations, and support.",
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
