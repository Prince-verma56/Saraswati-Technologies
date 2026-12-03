import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Container } from "@/components/layout/container"
import { EditorialMasthead, Prose } from "@/components/content/editorial"
import { industriesPage } from "@/lib/cms/pages/site-pages"
import { getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageContent(industriesPage)
  if (!page) return { title: "Industries", robots: { index: false } }
  const intro = page.content.sections.intro.data
  return buildMetadata("page", "industries", { title: intro.heading || intro.eyebrow, description: intro.description, path: "/industries" })
}

/**
 * Industries served. There is no verified built-in copy, so this route only
 * exists once an administrator publishes the Industries page.
 */
export default async function IndustriesPage() {
  const page = await getPageContent(industriesPage)
  if (!page) notFound()
  const { sections } = page.content
  const intro = sections.intro.data
  const items = sections.industries.visible ? sections.industries.data.items : []

  return (
    <div className="w-full">
      <EditorialMasthead eyebrow={intro.eyebrow} title={intro.heading} description={intro.description} />
      {items.length > 0 && (
        <div className="section-y">
          <Container>
            <ul data-motion="staggerReveal" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {items.map((industry, index) => (
                <li key={`${index}-${industry.name}`} className="rounded-[1.75rem] border border-border/80 bg-white p-6 sm:p-7">
                  <span className="font-mono text-xs font-semibold text-primary">{String(index + 1).padStart(2, "0")}</span>
                  <h2 className="mt-3 text-lg font-bold tracking-[-0.015em] text-ink">{industry.name}</h2>
                  <Prose text={industry.description} className="mt-2 text-sm" />
                </li>
              ))}
            </ul>
          </Container>
        </div>
      )}
    </div>
  )
}
