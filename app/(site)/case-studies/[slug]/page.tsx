import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { ExternalLink } from "lucide-react"
import { Container } from "@/components/layout/container"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { ContentBlock, EditorialMasthead, EnquiryButton, FactRow, Gallery, Prose } from "@/components/content/editorial"
import { getCaseStudyBySlug } from "@/lib/content/editorial"
import { buildMetadata } from "@/lib/content/seo"

interface CaseStudyPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: CaseStudyPageProps): Promise<Metadata> {
  const { slug } = await params
  const lookup = await getCaseStudyBySlug(slug)
  if (lookup.kind !== "found") return { title: "Case study not found" }
  const study = lookup.item
  const cover = study.coverImageId ? lookup.images[study.coverImageId] : undefined
  return buildMetadata("case_study", study.id ?? "", {
    title: study.title,
    description: study.brief || study.title,
    path: `/case-studies/${study.slug}`,
    image: cover ? { url: cover.src, alt: cover.alt } : undefined,
  })
}

async function CaseStudyDetail({ params }: CaseStudyPageProps) {
  const { slug } = await params
  const lookup = await getCaseStudyBySlug(slug)
  if (lookup.kind === "redirect") permanentRedirect(`/case-studies/${lookup.slug}`)
  if (lookup.kind === "missing") notFound()

  const { item: study, images } = lookup
  const cover = study.coverImageId ? images[study.coverImageId] ?? null : null
  const gallery = study.gallery.flatMap((entry) => (images[entry.mediaId] ? [{ image: images[entry.mediaId], caption: entry.caption }] : []))
  // The published snapshot only carries the client name when display permission was recorded.
  const clientName = study.clientDisplayApproved ? study.clientName : ""
  const blocks = [
    { title: "The challenge", text: study.challenge },
    { title: "Scope of work", text: study.scopeOfWork },
    { title: "The solution", text: study.solution },
    { title: "Outcome", text: study.outcome },
  ].filter((block) => block.text.trim())

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={study.industry || "Case study"} title={study.title} description={study.brief || undefined} image={cover} backHref="/case-studies" backLabel="All case studies">
        <EnquiryButton href="/contact" label="Discuss a similar project" />
        <FactRow
          items={[
            { label: "Client", value: clientName },
            { label: "Industry", value: study.industry },
          ]}
        />
      </EditorialMasthead>

      <div className="section-y">
        <Container className="space-y-6">
          {blocks.map((block) => (
            <ContentBlock key={block.title} title={block.title}>
              <Prose text={block.text} />
            </ContentBlock>
          ))}
          {gallery.length > 0 && (
            <ContentBlock title="Gallery">
              <Gallery items={gallery} />
            </ContentBlock>
          )}
          {study.supportingLinks.length > 0 && (
            <ContentBlock title="Further reading">
              <ul className="space-y-2">
                {study.supportingLinks.map((link) => (
                  <li key={link.url} className="flex items-center gap-2 text-sm">
                    <ExternalLink aria-hidden="true" className="size-3.5 text-primary" />
                    <LineLink href={link.url} className="font-semibold text-ink hover:text-primary">
                      {link.label}
                    </LineLink>
                  </li>
                ))}
              </ul>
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

export default async function CaseStudyPage({ params }: CaseStudyPageProps) {
  return <CaseStudyDetail params={params} />
}
