import type { Metadata } from "next"
import { Fragment, type ReactNode } from "react"
import { ServicesHero } from "@/components/services/services-hero"
import { ServicesList } from "@/components/services/services-list"
import { ServicesScopeCallout } from "@/components/services/services-scope-callout"
import { LearningHubSection } from "@/components/services/learning-hub-section"
import { PageFeedback } from "@/components/content/page-feedback"
import { ContactCta } from "@/components/home/contact-cta"
import { StructuredData } from "@/components/content/structured-data"
import { defaultPageContent } from "@/lib/cms/define"
import { servicesPage } from "@/lib/cms/pages/site-pages"
import { getServiceChapters } from "@/lib/content/editorial"
import { getPageContent, pickImage } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "services", {
    title: "SAP Managed Services & Technical Basis Support",
    description:
      "Technical SAP Basis support from Saraswati Technologies: system monitoring, Basis administration, kernel and SPS maintenance, HANA administration, migrations and backups.",
    path: "/services",
  })
}

export default async function ServicesPage() {
  const [page, chapters] = await Promise.all([getPageContent(servicesPage), getServiceChapters()])
  const content = page?.content ?? defaultPageContent(servicesPage)
  const images = page?.images ?? {}
  const { sections } = content
  const cta = sections.cta.data

  // Masthead and chapters are locked; the Learning Hub block, scope, feedback
  // and CTA follow the managed order and visibility.
  const flowing: Record<string, () => ReactNode> = {
    learningHub: () => (
      <LearningHubSection
        content={sections.learningHub.data}
        image={pickImage(
          images,
          sections.learningHub.data.image,
          "/images/generated/products/sap-learning-hub-partner-edition.png",
          "Illustrative glass render of an open book representing SAP Learning Hub"
        )}
      />
    ),
    scope: () => <ServicesScopeCallout />,
    feedback: () => <PageFeedback question="Was this services overview useful?" />,
    cta: () => (
      <div className="pt-[clamp(4rem,2.75rem+4.2vw,7rem)]">
        <ContactCta eyebrow={cta.eyebrow} title={cta.title} description={cta.description} ctaLabel={cta.ctaLabel} />
      </div>
    ),
  }

  return (
    <div className="w-full">
      <StructuredData type="page" targetKey="services" />
      <ServicesHero content={sections.hero.data} />
      <ServicesList chapters={chapters} />
      {content.order
        .filter((key) => key in flowing && sections[key].visible)
        .map((key) => (
          <Fragment key={key}>{flowing[key]()}</Fragment>
        ))}
    </div>
  )
}
