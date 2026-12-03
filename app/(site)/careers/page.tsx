import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArrowUpRight, BriefcaseBusiness, MapPin } from "lucide-react"
import { Container } from "@/components/layout/container"
import { EditorialMasthead } from "@/components/content/editorial"
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/admin/validation/editorial"
import { formatDate } from "@/lib/admin/format"
import { defaultPageContent } from "@/lib/cms/define"
import { careersPage } from "@/lib/cms/pages/site-pages"
import { getOpenJobs } from "@/lib/content/editorial"
import { getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageContent(careersPage)
  const intro = (page?.content ?? defaultPageContent(careersPage)).sections.intro.data
  return buildMetadata("page", "careers", { title: intro.heading, description: intro.description || intro.heading, path: "/careers" })
}

/** Open positions. The route exists only while the Careers module is enabled. */
export default async function CareersPage() {
  const [jobs, page] = await Promise.all([getOpenJobs(), getPageContent(careersPage)])
  if (jobs === null) notFound()
  const intro = (page?.content ?? defaultPageContent(careersPage)).sections.intro.data

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={intro.eyebrow} title={intro.heading} description={intro.description || undefined} />
      <div className="section-y">
        <Container>
          {jobs.length === 0 ? (
            <p className="rounded-[1.75rem] border border-border/80 bg-white px-6 py-10 text-center text-[15px] text-body">{intro.emptyMessage}</p>
          ) : (
            <ul data-motion="staggerReveal" className="divide-y divide-border/80 overflow-hidden rounded-[1.75rem] border border-border/80 bg-white">
              {jobs.map((job) => (
                <li key={job.slug}>
                  <Link href={`/careers/${job.slug}`} className="group flex flex-col gap-3 p-6 transition-colors hover:bg-brand-mist/50 sm:flex-row sm:items-center sm:justify-between sm:p-7">
                    <div className="min-w-0">
                      {job.department && <p className="text-eyebrow text-primary">{job.department}</p>}
                      <h2 className="mt-1.5 text-lg font-bold tracking-[-0.015em] text-ink group-hover:text-primary">{job.title}</h2>
                      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-body/80">
                        {job.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin aria-hidden="true" className="size-3.5" /> {job.location}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5">
                          <BriefcaseBusiness aria-hidden="true" className="size-3.5" /> {EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                        </span>
                        {job.deadline && <span>Apply by {formatDate(job.deadline)}</span>}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-ink group-hover:text-primary">
                      View role <ArrowUpRight className="size-4" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Container>
      </div>
    </div>
  )
}
