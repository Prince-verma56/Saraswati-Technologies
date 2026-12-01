import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { POLICIES } from "@/components/policies/policy-data"
import { PolicyView } from "@/components/policies/policy-view"

interface PolicyPageProps {
  params: Promise<{ slug: string }>
}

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
}: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params
  const policy = POLICIES[slug]

  if (!policy) {
    return {
      title: "Policy Not Found | Saraswati Technologies",
      description: "Official legal and compliance policies for Saraswati Technologies.",
    }
  }

  return {
    title: `${policy.title} | Saraswati Technologies Legal & Compliance`,
    description: `${policy.subtitle} Official terms governing SAP hosting, remote access, and Basis administration services.`,
  }
}

export default async function PolicyDetailPage({ params }: PolicyPageProps) {
  const { slug } = await params
  const policy = POLICIES[slug]

  if (!policy) {
    notFound()
  }

  return <PolicyView policy={policy} />
}
