export interface TrustedPartner {
  name: string
  logoUrl: string
  alt: string
  width: number
  height: number
}

export const TRUSTED_PARTNERS: TrustedPartner[] = [
  {
    name: "SAP",
    logoUrl: "/images/partners/sap.png",
    alt: "SAP logo",
    width: 491,
    height: 240,
  },
  {
    name: "AWS",
    logoUrl: "/images/partners/aws.png",
    alt: "Amazon Web Services logo",
    width: 2549,
    height: 1578,
  },
  {
    name: "Microsoft Azure",
    logoUrl: "/images/partners/microsoft-azure.png",
    alt: "Microsoft Azure logo",
    width: 341,
    height: 341,
  },
  {
    name: "Google Cloud",
    logoUrl: "/images/partners/google-cloud.png",
    alt: "Google Cloud logo",
    width: 250,
    height: 89,
  },
  {
    name: "Red Hat",
    logoUrl: "/images/partners/red-hat.png",
    alt: "Red Hat logo",
    width: 2116,
    height: 933,
  },
]

export interface FeaturedSolution {
  id: string
  productSlug: string
  title: string
  subtitle: string
  image?: string | null
  visualUrl?: string | null
  isHighlighted?: boolean
  href: string
}

export const FEATURED_SOLUTIONS: FeaturedSolution[] = [
  {
    id: "s4hana",
    productSlug: "sap-s-4hana-2025-with-fiori-faa",
    title: "SAP S/4HANA",
    subtitle: "Next-gen ERP for the intelligent enterprise",
    visualUrl: null,
    image: null,
    isHighlighted: true,
    href: "/products",
  },
  {
    id: "b1",
    productSlug: "sap-business-one-2608",
    title: "SAP Business One",
    subtitle: "Integrated ERP for growing businesses",
    visualUrl: null,
    image: null,
    href: "/products",
  },
  {
    id: "ecc",
    productSlug: "sap-ecc-6-0-ehp8-ides",
    title: "SAP ECC",
    subtitle: "Reliable & customizable ERP core",
    visualUrl: null,
    image: null,
    href: "/products",
  },
  {
    id: "hana",
    productSlug: "sap-hana-xsa-2-7",
    title: "SAP HANA",
    subtitle: "In-memory database for real-time insights",
    visualUrl: null,
    image: null,
    href: "/products",
  },
  {
    id: "bwbi",
    productSlug: "sap-bi-bw-7-5-on-hana",
    title: "SAP BW/BI",
    subtitle: "Business intelligence & data warehousing",
    visualUrl: null,
    image: null,
    href: "/products",
  },
]

export type ProductDeployment = "Cloud" | "On-Premises" | "Hybrid"
export type ProductCategory =
  | "ERP Solutions"
  | "Database & Platform"
  | "Analytics & BI"
  | "Industry Solutions"
  | "Add-Ons & Tools"

export interface HomepageProductItem {
  id: string
  slug: string
  title: string
  category: ProductCategory
  deployment: ProductDeployment
  description: string
  image?: string | null
  visualUrl?: string | null
  badgeLabel?: string
}

export const HOMEPAGE_PRODUCTS: HomepageProductItem[] = [
  {
    id: "s4hana-cloud",
    slug: "sap-s4hana-cloud",
    title: "SAP S/4HANA",
    category: "ERP Solutions",
    deployment: "Cloud",
    description: "Next-generation ERP for digital transformation and enterprise scale.",
    visualUrl: null,
    image: null,
    badgeLabel: "Featured",
  },
  {
    id: "b1-cloud",
    slug: "sap-business-one",
    title: "SAP Business One",
    category: "ERP Solutions",
    deployment: "Cloud",
    description: "Integrated ERP designed for small and mid-sized enterprises.",
    visualUrl: null,
    image: null,
  },
  {
    id: "ecc-prem",
    slug: "sap-ecc-60",
    title: "SAP ECC",
    category: "ERP Solutions",
    deployment: "On-Premises",
    description: "A robust and customizable enterprise core ERP platform.",
    visualUrl: null,
    image: null,
  },
  {
    id: "hana-db",
    slug: "sap-hana-db",
    title: "SAP HANA",
    category: "Database & Platform",
    deployment: "Cloud",
    description: "In-memory database platform for real-time data processing.",
    visualUrl: null,
    image: null,
  },
  {
    id: "bw-bi",
    slug: "sap-bw-bi",
    title: "SAP BW/BI",
    category: "Analytics & BI",
    deployment: "Cloud",
    description: "Business intelligence and enterprise data warehousing engine.",
    visualUrl: null,
    image: null,
  },
  {
    id: "mdg",
    slug: "sap-mdg",
    title: "SAP MDG",
    category: "Database & Platform",
    deployment: "Cloud",
    description: "Master data governance for data quality, consistency, and compliance.",
    visualUrl: null,
    image: null,
  },
  {
    id: "pi-po",
    slug: "sap-pi-po",
    title: "SAP PI/PO",
    category: "Add-Ons & Tools",
    deployment: "On-Premises",
    description: "Process integration and enterprise connectivity middleware.",
    visualUrl: null,
    image: null,
  },
  {
    id: "btp",
    slug: "sap-btp",
    title: "SAP BTP",
    category: "Database & Platform",
    deployment: "Cloud",
    description: "Build, extend and integrate business applications in the cloud.",
    visualUrl: null,
    image: null,
  },
  {
    id: "signavio",
    slug: "sap-signavio",
    title: "SAP Signavio",
    category: "Analytics & BI",
    deployment: "Hybrid",
    description: "Business process modeling, transformation and workflow mining.",
    visualUrl: null,
    image: null,
  },
  {
    id: "successfactors",
    slug: "sap-successfactors",
    title: "SAP SuccessFactors",
    category: "Industry Solutions",
    deployment: "Cloud",
    description: "Cloud HR, recruitment, and employee lifecycle management.",
    visualUrl: null,
    image: null,
  },
  {
    id: "ibp",
    slug: "sap-ibp",
    title: "SAP IBP",
    category: "Industry Solutions",
    deployment: "Hybrid",
    description: "Integrated business planning and supply chain optimization.",
    visualUrl: null,
    image: null,
  },
  {
    id: "field-service",
    slug: "sap-field-service",
    title: "SAP Field Service",
    category: "Industry Solutions",
    deployment: "Cloud",
    description: "Field service dispatch, technician mobility and asset maintenance.",
    visualUrl: null,
    image: null,
  },
]

export interface ServiceCapability {
  title: string
  subtitle: string
  iconName: "HighAvailability" | "EnterpriseSecurity" | "Performance" | "BackupRecovery"
}

export const SERVICE_CAPABILITIES: ServiceCapability[] = [
  {
    title: "High Availability",
    subtitle: "Enterprise uptime targets with redundant infrastructure and failover.",
    iconName: "HighAvailability",
  },
  {
    title: "Enterprise Security",
    subtitle: "SSL encrypted remote access, firewall isolation and access control.",
    iconName: "EnterpriseSecurity",
  },
  {
    title: "Performance at Scale",
    subtitle: "High-speed SSD I/O bandwidth tuned for large SAP memory footprints.",
    iconName: "Performance",
  },
  {
    title: "Backup & Recovery",
    subtitle: "Automated daily snapshot routines ensuring disaster recovery readiness.",
    iconName: "BackupRecovery",
  },
]

export interface CompanyMetric {
  value: string
  label: string
  icon: "Award" | "Server" | "Users"
}

export const COMPANY_METRICS: CompanyMetric[] = [
  {
    value: "10+",
    label: "Years of Experience",
    icon: "Award",
  },
  {
    value: "500+",
    label: "SAP Instances Hosted",
    icon: "Server",
  },
  {
    value: "100+",
    label: "Enterprise Clients",
    icon: "Users",
  },
]

export interface VerifiedTestimonial {
  id: string
  name: string
  role: string
  company: string
  location: string
  quote: string
}

export const VERIFIED_TESTIMONIALS: VerifiedTestimonial[] = [
  {
    id: "sun-metallics",
    name: "Ajay Lalgarhia",
    role: "Director",
    company: "Sun Metallics & Alloys Pvt. Ltd.",
    location: "Mumbai, India",
    quote:
      "Excellent SAP remote server access with prompt technical support whenever required. The team consistently ensures our SAP environment runs without disruption.",
  },
  {
    id: "enfogen",
    name: "Faraz Moshin",
    role: "CEO",
    company: "Enfogen Consulting",
    location: "London, UK",
    quote:
      "Reliable SAP hosting infrastructure that enables our international consulting team to operate smoothly. Highly dependable 24x7 technical Basis support.",
  },
  {
    id: "noblq",
    name: "Gireesh Tophakhane",
    role: "Vice President",
    company: "NoblQ",
    location: "Global Operations",
    quote:
      "High uptime and dedicated Basis support for complex enterprise environments. Saraswati Technologies provides the stability our clients depend upon.",
  },
  {
    id: "logigogo",
    name: "Oritra Banerjee",
    role: "SAP Head",
    company: "Logigogo Consulting",
    location: "Enterprise Practice",
    quote:
      "Seamless server provisioning and robust connectivity across our team. Their Basis expertise makes complex configuration requests straightforward.",
  },
  {
    id: "sapocom",
    name: "Anurag Goel",
    role: "CEO",
    company: "SAPOCOM Technologies",
    location: "Consulting Practice",
    quote:
      "Consistent performance and 24x7 technical availability for our implementation projects. The turnaround time for support requests is commendable.",
  },
]
