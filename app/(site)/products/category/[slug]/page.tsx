import { Suspense } from "react"
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer"
import { CatalogueSkeleton } from "@/components/feedback/skeletons"
import { ProductCategory, ProductDeployment } from "@/data/catalogue/products-data"
import type { Metadata } from "next"

/**
 * The site layout's navigation reads the pathname outside a Suspense boundary.
 * Known slugs are still prerendered at build time; this lets Next.js regenerate
 * them on the server after a CMS publish or cache revalidation instead of
 * failing the static-shell check (which returned HTTP 500 in production).
 */
export const instant = false

export function generateStaticParams() {
  return [
    { slug: "cloud-servers" },
    { slug: "on-premises-servers" },
    { slug: "erp-solutions" },
    { slug: "database-platform" },
    { slug: "analytics-bi" },
    { slug: "industry-solutions" },
    { slug: "add-ons-tools" },
  ]
}

interface CategoryConfig {
  title: string
  subtitle: string
  initialCategory?: ProductCategory | "All"
  initialDeployment?: ProductDeployment | "All"
}

function resolveCategory(slug: string): CategoryConfig {
  switch (slug) {
    case "cloud-servers":
      return {
        title: "SAP Cloud Servers & Remote Access",
        subtitle:
          "High-speed SSL remote server access with dedicated technical Basis support and same-day provisioning.",
        initialDeployment: "Cloud",
      }
    case "on-premises-servers":
      return {
        title: "SAP On-Premises Dedicated Servers",
        subtitle:
          "Dedicated enterprise server configurations with full Basis infrastructure monitoring and maintenance.",
        initialDeployment: "On-Premises",
      }
    case "erp-solutions":
      return {
        title: "SAP ERP Enterprise Solutions",
        subtitle:
          "Core digital enterprise ERP platforms including SAP S/4HANA, SAP Business One, and SAP ECC 6.0.",
        initialCategory: "ERP Solutions",
      }
    case "database-platform":
      return {
        title: "SAP Database & Cloud Platform",
        subtitle:
          "In-memory SAP HANA databases, SAP Datasphere, BTP cloud environments, and Master Data Governance.",
        initialCategory: "Database & Platform",
      }
    case "analytics-bi":
      return {
        title: "SAP Analytics, BI & Process Intelligence",
        subtitle:
          "Enterprise data warehousing, SAP Analytics Cloud (SAC), BW/4HANA, and SAP Signavio process mining.",
        initialCategory: "Analytics & BI",
      }
    case "industry-solutions":
      return {
        title: "SAP Industry & Line-of-Business Solutions",
        subtitle:
          "Specialized enterprise suites for Retail, Insurance, SuccessFactors HR, IBP supply chain, and Asset Management.",
        initialCategory: "Industry Solutions",
      }
    case "add-ons-tools":
      return {
        title: "SAP Middleware, Tools & Technical Add-Ons",
        subtitle:
          "Process integration (PI/PO), Governance Risk & Compliance (GRC), Global Trade Services (GTS), and developer tools.",
        initialCategory: "Add-Ons & Tools",
      }
    default:
      return {
        title: `SAP Systems: ${slug.replace(/-/g, " ")}`,
        subtitle: "Verified SAP server configurations and managed technical Basis infrastructure.",
      }
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const config = resolveCategory(slug)

  return {
    title: `${config.title} | Saraswati Technologies`,
    description: config.subtitle,
  }
}

/** Reads URL data inside the Suspense boundary so the route shell stays shareable. */
async function CategoryContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const config = resolveCategory(slug)

  return (
    <CatalogueExplorer
      initialCategory={config.initialCategory}
      initialDeployment={config.initialDeployment}
      title={config.title}
      subtitle={config.subtitle}
    />
  )
}

export default function ProductCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  return (
    <Suspense fallback={<CatalogueSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  )
}
