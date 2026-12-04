import { Suspense } from "react"
import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { ContactDetails } from "@/components/contact/contact-details"
import { ContactForm } from "@/components/contact/contact-form"
import { Skeleton } from "@/components/ui/skeleton"
import { contactPage } from "@/lib/cms/pages/site-pages"
import { defaultPageContent } from "@/lib/cms/define"
import { getBusinessIdentity, getCompanySettings, getPageContent } from "@/lib/content/site"
import { buildMetadata } from "@/lib/content/seo"

export function generateMetadata(): Promise<Metadata> {
  return buildMetadata("page", "contact", {
    title: "Contact Us | Saraswati Technologies SAP Operations Center",
    description:
      "Get in touch with our 24x7 SAP technical desk in Sri Ganganagar, Rajasthan for server scoping, Basis administration, or urgent incident response.",
    path: "/contact",
  })
}

function ContactFallback() {
  return (
    <div className="py-16">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <Skeleton className="h-8 w-48 rounded" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
          <div className="lg:col-span-7">
            <Skeleton className="h-96 w-full rounded-3xl" />
          </div>
        </div>
      </Container>
    </div>
  )
}

export default async function ContactPage() {
  const [page, settings, identity] = await Promise.all([getPageContent(contactPage), getCompanySettings(), getBusinessIdentity()])
  const content = page?.content ?? defaultPageContent(contactPage)
  return (
    <div className="w-full py-12 sm:py-16 md:py-20 bg-background">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <ContactDetails settings={settings} intro={content.sections.intro.data} escalation={content.sections.escalation} identity={identity} />
          </div>
          <div className="lg:col-span-7">
            <Suspense fallback={<ContactFallback />}>
              <ContactForm />
            </Suspense>
          </div>
        </div>
      </Container>
    </div>
  )
}
