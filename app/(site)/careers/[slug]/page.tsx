import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Container } from "@/components/layout/container"
import { CheckList, ContentBlock, EditorialMasthead, FactRow, Prose } from "@/components/content/editorial"
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/admin/validation/editorial"
import { formatDate } from "@/lib/admin/format"
import { getJobBySlug } from "@/lib/content/editorial"
import { buildMetadata } from "@/lib/content/seo"

interface JobPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: JobPageProps): Promise<Metadata> {
  const { slug } = await params
  const result = await getJobBySlug(slug)
  if (!result) return { title: "Position not found" }
  const { job } = result
  return buildMetadata("job", job.id ?? "", {
    title: job.title,
    description: [job.department, job.location, EMPLOYMENT_TYPE_LABELS[job.employmentType]].filter(Boolean).join(" · "),
    path: `/careers/${job.slug}`,
  })
}

async function JobDetail({ params }: JobPageProps) {
  const { slug } = await params
  const result = await getJobBySlug(slug)
  if (!result) notFound()
  const { job } = result

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={job.department || "Careers"} title={job.title} backHref="/careers" backLabel="All open positions">
        <FactRow
          items={[
            { label: "Location", value: job.location },
            { label: "Employment", value: EMPLOYMENT_TYPE_LABELS[job.employmentType] },
            { label: "Experience", value: job.experience },
            { label: "Apply by", value: job.deadline ? formatDate(job.deadline) : "" },
          ]}
        />
      </EditorialMasthead>

      <div className="section-y">
        <Container className="space-y-6">
          {job.description.trim() && (
            <ContentBlock title="About the role">
              <Prose text={job.description} />
            </ContentBlock>
          )}
          {job.responsibilities.length > 0 && (
            <ContentBlock title="Responsibilities">
              <CheckList items={job.responsibilities} />
            </ContentBlock>
          )}
          {job.requiredSkills.length > 0 && (
            <ContentBlock title="Required skills">
              <CheckList items={job.requiredSkills} />
            </ContentBlock>
          )}
          {job.applicationInstructions.trim() && (
            <ContentBlock title="How to apply">
              <Prose text={job.applicationInstructions} />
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

export default async function JobPage({ params }: JobPageProps) {
  return <JobDetail params={params} />
}
