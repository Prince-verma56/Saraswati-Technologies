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

/**
 * A client review exactly as Saraswati Technologies publishes it on its own
 * site. The quote is verbatim — paragraphs are kept as written — and the logo
 * is the company's own mark, taken from the same published review block. No
 * quote, author, role, rating or location on this list is written by us.
 */
export interface VerifiedTestimonial {
  id: string
  /** Absent where the published review is attributed to the company only. */
  name?: string
  role?: string
  company: string
  /** Only where the published review states one. */
  location?: string
  /** Verbatim. Each entry is one paragraph, in the published order. */
  quote: string[]
  rating: 5
  logo: {
    src: string
    alt: string
    width: number
    height: number
  }
}

/**
 * The reviews published at https://saraswatitechnologies.in/ (read 2026-12-04),
 * with the company logos published beside them. This is the only list of client
 * feedback on the site: the homepage carousel, /reviews and the About page all
 * read from it, so a review can never drift between pages.
 */
export const VERIFIED_TESTIMONIALS: VerifiedTestimonial[] = [
  {
    id: "noblq",
    name: "Gireesh Tophakhane",
    role: "Vice President",
    company: "NoblQ",
    rating: 5,
    quote: [
      "We have been using Saraswati Technologies ECC & S/4HANA dedicated server access services for the last five years. Throughout this time, your services have consistently been fast, secure, and safe.",
      "Thank you for your continued support.",
    ],
    logo: { src: "/images/clients/noblq.jpg", alt: "NoblQ logo", width: 218, height: 101 },
  },
  {
    id: "logigogo",
    name: "Oritra Banerjee",
    role: "SAP Head",
    company: "Logigogo Consulting",
    rating: 5,
    quote: [
      "We are currently utilizing Saraswati Technologies' dedicated SAP server hosting services for our supply chain and development operations.",
      "By leveraging their ready-to-use systems pre-loaded with master data, we have significantly streamlined our Proof of Concept (POC) workflows. Furthermore, the competitive pricing of these hosting plans has allowed us to substantially reduce our overall POC costs.",
    ],
    logo: { src: "/images/clients/logigogo-consulting.jpg", alt: "Logigogo Consulting logo", width: 241, height: 200 },
  },
  {
    id: "sapocom",
    name: "Anurag Goel",
    role: "CEO",
    company: "SAPOCOM Technologies",
    rating: 5,
    quote: [
      "We are currently utilizing Saraswati Technologies' dedicated SAP server hosting, which includes SSL-enabled functionality for cloud connections. We have found the service to be simple, fast, and secure.",
    ],
    logo: { src: "/images/clients/sapocom-technologies.jpg", alt: "SAPOCOM Technologies logo", width: 139, height: 97 },
  },
  {
    id: "pax-identity",
    name: "Manoj Kumar",
    role: "Director",
    company: "Pax Identity Limited",
    rating: 5,
    quote: [
      "We are currently utilizing Saraswati Technologies' dedicated SAP server hosting for our SAP SuccessFactors integration. We are pleased to announce that, with the assistance of the ST team, we have successfully completed this integration in a cost-effective and efficient manner.",
    ],
    logo: { src: "/images/clients/pax-identity.png", alt: "Pax Identity logo", width: 243, height: 81 },
  },
  {
    id: "tcube-ai",
    name: "Rajesh Gupta",
    role: "CEO",
    company: "Tcube.AI",
    rating: 5,
    quote: [
      "We are currently utilizing Saraswati Technologies' dedicated SAP server hosting services for our product development.",
      "We have found the service to be highly secure, reliable, and fast. Additionally, the pricing is approximately 50% more cost-effective compared to other cloud service providers.",
    ],
    logo: { src: "/images/clients/tcube-ai.png", alt: "Tcube.AI logo", width: 450, height: 137 },
  },
  {
    id: "in2it",
    company: "In2IT Technologies",
    location: "Noida, India",
    rating: 5,
    quote: [
      "We are currently utilizing Saraswati Technologies' dedicated SAP hosting for our internal product development and integration services.",
      "We would like to express our appreciation for your managed SAP S/4HANA server solutions. The services provided are cost-effective, and we are very satisfied with the level of support we have received.",
    ],
    logo: { src: "/images/clients/in2it-technologies.jpg", alt: "In2IT Technologies logo", width: 208, height: 161 },
  },
]
