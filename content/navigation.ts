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
        description: "SSL-secured remote access to SAP GUI and Fiori environments for project teams.",
      },
      {
        title: "Backup & Disaster Recovery",
        href: "/solutions#backup-dr",
        description: "Scheduled backups and documented restore procedures for hosted systems.",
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
      {
        // Links to the catalogue product, which carries the single verified
        // price for this offering; the /services block tells the longer story.
        title: "SAP Learning Hub",
        href: "/products/sap-learning-hub-partner-edition",
        description: "SAP Learning Hub Partner Edition subscription — SAP's learning resources, practice environments and certification attempts.",
        badge: "Partner Edition",
      },
    ],
  },
  {
    title: "Services",
    href: "/services",
    children: [
      {
        title: "System Monitoring",
        href: "/services#monitoring-telemetry",
        description: "Continuous monitoring and alerting across application, database and OS layers.",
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
      {
        title: "Software & Downloads",
        href: "/downloads",
        description: "Official installation packages for Windows and macOS, with step-by-step setup documentation.",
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
