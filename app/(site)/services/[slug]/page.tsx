import Link from "next/link"
import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { Container } from "@/components/layout/container"
import { CheckList, ContentBlock, EditorialMasthead, EnquiryButton, Gallery, NumberedSteps, Prose } from "@/components/content/editorial"
import { getServiceBySlug } from "@/lib/content/editorial"
import { buildMetadata } from "@/lib/content/seo"

interface ServicePageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { slug } = await params
  const lookup = await getServiceBySlug(slug)
  if (lookup.kind !== "found") return { title: "Service not found" }
  const service = lookup.item
  const cover = service.coverImageId ? lookup.images[service.coverImageId] : undefined
  return buildMetadata("service", service.id ?? "", {
    title: service.title,
    description: service.shortDescription,
    path: `/services/${service.slug}`,
    image: cover ? { url: cover.src, alt: cover.alt } : undefined,
  })
}

/** Resolves the slug (404 / permanent redirect happen before streaming). */
async function ServiceDetail({ params }: ServicePageProps) {
  const { slug } = await params
  const lookup = await getServiceBySlug(slug)
  if (lookup.kind === "redirect") permanentRedirect(`/services/${lookup.slug}`)
  if (lookup.kind === "missing") notFound()

  const { item: service, images } = lookup
  const cover = service.coverImageId ? images[service.coverImageId] ?? null : null
  const gallery = service.gallery.flatMap((entry) => (images[entry.mediaId] ? [{ image: images[entry.mediaId], caption: entry.caption }] : []))
  const steps = service.technicalScope.map((item) => ({ title: item.title, text: item.description }))

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={service.category} title={service.title} description={service.shortDescription} image={cover} backHref="/services" backLabel="All services">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <EnquiryButton href={`/contact?service=${encodeURIComponent(service.slug)}`} label="Discuss this service" />
          <Link href={`/services#${service.slug}`} className="text-sm font-semibold text-body underline decoration-current/30 underline-offset-4 transition-colors hover:text-primary">
            See it in the services overview
          </Link>
        </div>
      </EditorialMasthead>

      <div className="section-y">
        <Container className="space-y-6">
          {service.fullDescription.trim() && (
            <ContentBlock title="Overview">
              <Prose text={service.fullDescription} />
            </ContentBlock>
          )}
          {service.keyFeatures.length > 0 && (
            <ContentBlock title="Key features">
              <CheckList items={service.keyFeatures} />
            </ContentBlock>
          )}
          {steps.length > 0 && (
            <ContentBlock title="Technical scope">
              <NumberedSteps items={steps} />
            </ContentBlock>
          )}
          {gallery.length > 0 && (
            <ContentBlock title="Gallery">
              <Gallery items={gallery} />
            </ContentBlock>
          )}
        </Container>
      </div>
    </div>
  )
}

/**
 * Request-time route: CMS slugs are not known at build time, so the page is
 * rendered per request from cached published data. With Cache Components the
 * response has already started when the slug is checked, so an unknown slug
 * renders the not-found page with status 200 plus a robots "noindex" meta tag,
 * and a renamed slug redirects on the client. Search engines index neither URL.
 */
export const instant = false

export default async function ServiceDetailPage({ params }: ServicePageProps) {
  return <ServiceDetail params={params} />
}
