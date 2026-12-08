import type { Metadata } from "next"
import { Fragment, type ReactNode } from "react"
import { HomeHero } from "@/components/home/home-hero"
import { FeaturedSolutions } from "@/components/home/featured-solutions"
import { MajorProducts } from "@/components/home/major-products"
import { HomeProductExplorer } from "@/components/home/home-product-explorer"
import { HostingServicesSection } from "@/components/home/hosting-services-section"
import { AboutSection } from "@/components/home/about-section"
import { TestimonialsSection } from "@/components/home/testimonials-section"
import { ContactCta } from "@/components/home/contact-cta"
import { StructuredData } from "@/components/content/structured-data"
import { defaultPageContent } from "@/lib/cms/define"
import { homePage } from "@/lib/cms/pages/home"
import { getPageContent, pickImage } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "home", {
    title: "Saraswati Technologies | Enterprise SAP Hosting & Cloud Managed Services",
    description:
      "Enterprise-grade SAP hosting, remote server access, implementation, upgrades, and 24x7 managed technical Basis support services.",
    path: "/",
  })
}

export default async function HomePage() {
  const page = await getPageContent(homePage)
  const content = page?.content ?? defaultPageContent(homePage)
  const images = page?.images ?? {}
  const { sections } = content

  // Hero and featured products share the first frame and are locked in place;
  // the remaining sections follow the published order and visibility.
  // `services` is absent here because the managed-services chapter is rendered
  // where the published order reaches that key — see the note further down.
  const flowing: Record<string, () => ReactNode> = {
    explorer: () => <HomeProductExplorer eyebrow={sections.explorer.data.eyebrow} heading={sections.explorer.data.heading} />,
    about: () => (
      <AboutSection
        content={sections.about.data}
        image={pickImage(images, sections.about.data.image, "/images/company/about-office.png", "Illustrative render of a modern glass office building at dusk")}
      />
    ),
    testimonials: () => <TestimonialsSection content={sections.testimonials.data} />,
    cta: () => (
      <ContactCta
        eyebrow={sections.cta.data.eyebrow}
        title={sections.cta.data.title}
        description={sections.cta.data.description}
        ctaLabel={sections.cta.data.ctaLabel}
        ctaHref={sections.cta.data.ctaHref}
      />
    ),
  }

  return (
    <div className="home-atmosphere flex w-full flex-col overflow-x-clip">
      <StructuredData type="page" targetKey="home" />
      {/* First frame: on desktop the hero and the featured showcase share one viewport. */}
      <div className="flex flex-col lg:min-h-[100svh]">
        {/* 1. Immersive Architectural Hero (single permanent render) */}
        <HomeHero content={sections.hero.data} />

        {/* 2. Featured SAP Products — overlaps the hero's lower edge; the platforms dock floats on that boundary */}
        <FeaturedSolutions content={sections.featured.data} />
      </div>

      {/* 3. Major SAP platforms: discovery follows the featured four directly,
          so a visitor moves from four highlighted products straight into the
          wider grid before the site starts explaining services. */}
      <MajorProducts />

      {/* 4+. The managed order. Where it reaches `services`, the managed-services
          chapter renders — it keeps its published position and visibility, while
          the platforms grid above is pinned and always shown. */}
      {content.order.map((key) => {
        if (key === "services") {
          return sections.services.visible ? (
            <HostingServicesSection
              key="services"
              content={sections.services.data}
              image={pickImage(images, sections.services.data.image, "/images/services/services-sap-glass.png", "Layered glass SAP environment illustrating managed hosting")}
            />
          ) : null
        }
        if (!(key in flowing) || !sections[key].visible) return null
        return <Fragment key={key}>{flowing[key]()}</Fragment>
      })}
    </div>
  )
}
