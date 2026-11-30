import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export function generateStaticParams() {
  return [
    { slug: "cloud-servers" },
    { slug: "on-premises-servers" },
  ]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const readableTitle =
    slug === "cloud-servers"
      ? "SAP Cloud Servers"
      : slug === "on-premises-servers"
      ? "SAP On-Premises Servers"
      : `Category: ${slug}`

  return {
    title: readableTitle,
    description: `Browse verified ${readableTitle} with dedicated 24x7 technical Basis support.`,
  }
}

export default async function ProductCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const readableTitle =
    slug === "cloud-servers"
      ? "SAP Cloud Servers"
      : slug === "on-premises-servers"
      ? "SAP On-Premises Servers"
      : `Category: ${slug}`

  return (
    <RoutePlaceholder
      title={readableTitle}
      badge="Deployment Category"
      description={`Filtered catalogue view for ${readableTitle}, providing curated server configurations.`}
      targetPhase="Phase 04 (Product Catalogue & Search)"
      highlights={[
        "Source taxonomy alignment: verified 18 Cloud entries & 34 On-Premises entries",
        "Legacy category mapping from source identifiers (-c192291847 & -c193092211)",
        "Deployment-specific provisioning SLAs and duration options (1, 3, 6, 12 months)",
      ]}
    />
  )
}
