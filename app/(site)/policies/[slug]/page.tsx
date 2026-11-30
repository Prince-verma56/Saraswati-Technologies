import { RoutePlaceholder } from "@/components/site/route-placeholder"
import type { Metadata } from "next"

export function generateStaticParams() {
  return [
    { slug: "privacy-policy" },
    { slug: "terms-and-conditions" },
    { slug: "disclaimer" },
    { slug: "delivery-policy" },
    { slug: "refund-policy" },
  ]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const readableTitle =
    slug === "privacy-policy"
      ? "Privacy Policy"
      : slug === "terms-and-conditions"
      ? "Terms & Conditions"
      : slug === "disclaimer"
      ? "Service Disclaimer & Licensing"
      : slug === "delivery-policy"
      ? "Delivery Policy"
      : slug === "refund-policy"
      ? "Cancellation & Refund Policy"
      : `Legal Policy: ${slug}`

  return {
    title: readableTitle,
    description: `Official legal and compliance policies for Saraswati Technologies SAP hosting services.`,
  }
}

export default async function PolicyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const readableTitle =
    slug === "privacy-policy"
      ? "Privacy Policy"
      : slug === "terms-and-conditions"
      ? "Terms & Conditions"
      : slug === "disclaimer"
      ? "Service Disclaimer & Licensing"
      : slug === "delivery-policy"
      ? "Delivery Policy"
      : slug === "refund-policy"
      ? "Cancellation & Refund Policy"
      : `Legal Policy: ${slug}`

  return (
    <RoutePlaceholder
      title={readableTitle}
      badge="Compliance & Legal"
      description={`Official terms, service boundaries, and legal policies for ${readableTitle}.`}
      targetPhase="Phase 06 (Secondary Public Pages)"
      highlights={[
        "Source disclaimer preserved: charges are for technical Basis support services, not proprietary SAP software",
        "Licensing framework: systems operate under verified SAP NCL licensing guidelines",
        "Scope limitation: support covers Basis component availability; no training or IMG functional issue fixes",
        "Product fulfilment: delivery timeframes are product-specific (ranging from today to 1-2 hours)",
      ]}
    />
  )
}
