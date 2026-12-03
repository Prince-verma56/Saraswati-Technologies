import { Suspense } from "react"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { POLICIES, type PolicyDoc } from "@/components/policies/policy-data"
import { PolicyView } from "@/components/policies/policy-view"
import { DocumentSkeleton } from "@/components/feedback/skeletons"
import { defaultPageContent } from "@/lib/cms/define"
import { toParagraphs } from "@/lib/cms/fields"
import { policyPages } from "@/lib/cms/pages/site-pages"
import { getCompanySettings, getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

interface PolicyPageProps {
  params: Promise<{ slug: string }>
}

/**
 * The site layout's navigation reads the pathname outside a Suspense boundary.
 * Known slugs are still prerendered at build time; this lets Next.js regenerate
 * them on the server after a CMS publish or cache revalidation instead of
 * failing the static-shell check (which returned HTTP 500 in production).
 */
export const instant = false

export function generateStaticParams() {
  return [
    { slug: "privacy-policy" },
    { slug: "terms-and-conditions" },
    { slug: "disclaimer" },
    { slug: "delivery-policy" },
    { slug: "refund-policy" },
  ]
}

const definitionFor = (slug: string) => policyPages.find((page) => page.key === `policy-${slug}`)

export async function generateMetadata({ params }: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params
  const policy = POLICIES[slug]

  if (!policy || !definitionFor(slug)) {
    return {
      title: "Policy Not Found | Saraswati Technologies",
      description: "Official legal and compliance policies for Saraswati Technologies.",
    }
  }

  return buildMetadata("page", `policy-${slug}`, {
    title: `${policy.title} | Saraswati Technologies Legal & Compliance`,
    description: `${policy.subtitle} Official terms governing SAP hosting, remote access, and Basis administration services.`,
    path: `/policies/${slug}`,
  })
}

/** Reads URL data inside the Suspense boundary so the route shell stays shareable. */
async function PolicyContent({ params }: PolicyPageProps) {
  const { slug } = await params
  const definition = definitionFor(slug)

  if (!definition) {
    notFound()
  }

  const [page, settings] = await Promise.all([getPageContent(definition), getCompanySettings()])
  const content = page?.content ?? defaultPageContent(definition)
  const header = content.sections.header.data
  const policy: PolicyDoc = {
    slug,
    title: header.title,
    subtitle: header.subtitle,
    effectiveDate: header.effectiveDate,
    sections: content.sections.body.data.clauses.map((clause) => ({ heading: clause.heading, paragraphs: toParagraphs(clause.text) })),
  }

  return <PolicyView policy={policy} supportEmail={settings.supportEmail} />
}

export default function PolicyDetailPage({ params }: PolicyPageProps) {
  return (
    <Suspense fallback={<DocumentSkeleton />}>
      <PolicyContent params={params} />
    </Suspense>
  )
}
