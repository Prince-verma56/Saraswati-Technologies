import type { Metadata } from "next"
import { Fragment, type ReactNode } from "react"
import { AboutHero } from "@/components/about/about-hero"
import { AboutStory } from "@/components/about/about-story"
import { AboutExpertise } from "@/components/about/about-expertise"
import { AboutTimeline } from "@/components/about/about-timeline"
import { AboutApproach } from "@/components/about/about-approach"
import { AboutTrust } from "@/components/about/about-trust"
import { AboutFacility } from "@/components/about/about-facility"
import { AboutCta } from "@/components/about/about-cta"
import { PageFeedback } from "@/components/content/page-feedback"
import { StructuredData } from "@/components/content/structured-data"
import { defaultPageContent } from "@/lib/cms/define"
import { aboutPage } from "@/lib/cms/pages/site-pages"
import { getBusinessIdentity, getCompanySettings, getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "about", {
    title: "About Us | SAP Hosting & Basis Managed Services Since 2015",
    description:
      "Learn about Saraswati Technologies: founded in 2015 in Sri Ganganagar, Rajasthan, an authorized SAP PE Service Partner hosting 500+ systems with 24x7 NOC operations.",
    path: "/about",
  })
}

export default async function AboutPage() {
  const [page, settings, identity] = await Promise.all([getPageContent(aboutPage), getCompanySettings(), getBusinessIdentity()])
  const content = page?.content ?? defaultPageContent(aboutPage)
  const { sections } = content

  // The introduction is locked first; every other section follows the managed order.
  const flowing: Record<string, () => ReactNode> = {
    story: () => <AboutStory />,
    expertise: () => <AboutExpertise />,
    timeline: () => <AboutTimeline />,
    approach: () => <AboutApproach />,
    trust: () => <AboutTrust />,
    facility: () => <AboutFacility phone={settings.primaryPhone} identity={identity} />,
    cta: () => <AboutCta phone={settings.primaryPhone} />,
  }

  return (
    <div className="w-full">
      <StructuredData type="page" targetKey="about" />
      <AboutHero content={sections.hero.data} />
      {content.order
        .filter((key) => key in flowing && sections[key].visible)
        .map((key) => (
          <Fragment key={key}>{flowing[key]()}</Fragment>
        ))}
      <PageFeedback question="Did this page answer your questions about Saraswati Technologies?" />
    </div>
  )
}
