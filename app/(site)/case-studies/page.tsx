import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArrowUpRight } from "lucide-react"
import { Container } from "@/components/layout/container"
import { EditorialMasthead } from "@/components/content/editorial"
import { defaultPageContent } from "@/lib/cms/define"
import { caseStudiesPage } from "@/lib/cms/pages/site-pages"
import { getPublishedCaseStudies } from "@/lib/content/editorial"
import { getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageContent(caseStudiesPage)
  const intro = (page?.content ?? defaultPageContent(caseStudiesPage)).sections.intro.data
  return buildMetadata("page", "case-studies", {
    title: intro.eyebrow,
    description: intro.description || intro.heading,
    path: "/case-studies",
  })
}

/** Published case studies only. With none published the route does not exist. */
export default async function CaseStudiesPage() {
  const [{ items, images }, page] = await Promise.all([getPublishedCaseStudies(), getPageContent(caseStudiesPage)])
  if (items.length === 0) notFound()
  const intro = (page?.content ?? defaultPageContent(caseStudiesPage)).sections.intro.data

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={intro.eyebrow} title={intro.heading} description={intro.description || undefined} />
      <div className="section-y">
        <Container>
          <ul data-motion="staggerReveal" className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {items.map((study) => {
              const cover = study.coverImageId ? images[study.coverImageId] : undefined
              return (
                <li key={study.slug}>
                  <Link
                    href={`/case-studies/${study.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-border/80 bg-white transition-[border-color,box-shadow] duration-500 hover:border-primary/25 hover:shadow-float"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-brand-mist">
                      {cover && (
                        <Image
                          src={cover.src}
                          alt={cover.alt}
                          fill
                          unoptimized={cover.unoptimized}
                          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      {study.industry && <p className="text-eyebrow text-primary">{study.industry}</p>}
                      <h2 className="mt-2 text-xl font-bold leading-snug tracking-[-0.02em] text-ink">{study.title}</h2>
                      {study.brief && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-body">{study.brief}</p>}
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-bold text-ink transition-colors group-hover:text-primary">
                        Read the case study <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Container>
      </div>
    </div>
  )
}
