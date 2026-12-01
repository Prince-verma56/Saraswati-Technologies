import type { Metadata } from "next"
import { HomeHero } from "@/components/home/home-hero"
import { TrustStrip } from "@/components/home/trust-strip"
import { FeaturedSolutions } from "@/components/home/featured-solutions"
import { HomeProductExplorer } from "@/components/home/home-product-explorer"
import { HostingServicesSection } from "@/components/home/hosting-services-section"
import { AboutSection } from "@/components/home/about-section"
import { TestimonialsSection } from "@/components/home/testimonials-section"
import { ContactCta } from "@/components/home/contact-cta"

export const metadata: Metadata = {
  title: "Saraswati Technologies | Enterprise SAP Hosting & Cloud Managed Services",
  description:
    "Enterprise-grade SAP hosting, remote server access, implementation, upgrades, and 24x7 managed technical Basis support services.",
}

export default function HomePage() {
  return (
    <div className="flex flex-col w-full overflow-x-hidden">
      {/* 1. Immersive Architectural Hero */}
      <HomeHero />

      {/* 2. Trusted Technology Partners */}
      <TrustStrip />

      {/* 3. Featured SAP Solutions Ecosystem */}
      <FeaturedSolutions />

      {/* 4. Complete Interactive SAP Product Explorer */}
      <HomeProductExplorer />

      {/* 5. Reliable Managed Hosting & Infrastructure Showcase */}
      <HostingServicesSection />

      {/* 6. About Saraswati Technologies & Verified Capabilities */}
      <AboutSection />

      {/* 7. Verified Client Testimonials */}
      <TestimonialsSection />

      {/* 8. Conversion CTA Banner */}
      <ContactCta />
    </div>
  )
}
