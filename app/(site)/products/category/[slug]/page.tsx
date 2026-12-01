import { Suspense } from "react"
import { CatalogueExplorer } from "@/components/catalogue/catalogue-explorer"
import { Container } from "@/components/layout/container"
import { Skeleton } from "@/components/ui/skeleton"
import { ProductCategory, ProductDeployment } from "@/data/catalogue/products-data"
import type { Metadata } from "next"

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

function CategoryFallback() {
  return (
    <div className="py-16">
      <Container>
        <div className="space-y-4 max-w-xl mb-8">
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="h-10 w-96 rounded-lg" />
          <Skeleton className="h-5 w-80 rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Skeleton className="h-96 rounded-2xl hidden md:block" />
          <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        </div>
      </Container>
    </div>
  )
}

export default async function ProductCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const config = resolveCategory(slug)

  return (
    <Suspense fallback={<CategoryFallback />}>
      <CatalogueExplorer
        initialCategory={config.initialCategory}
        initialDeployment={config.initialDeployment}
        title={config.title}
        subtitle={config.subtitle}
      />
    </Suspense>
  )
}
