import { Suspense } from "react"
import type { Metadata } from "next"
import { Container } from "@/components/layout/container"
import { ContactDetails } from "@/components/contact/contact-details"
import { ContactForm } from "@/components/contact/contact-form"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Contact Us | Saraswati Technologies SAP Operations Center",
  description:
    "Get in touch with our 24x7 SAP technical desk in Sri Ganganagar, Rajasthan for server scoping, Basis administration, or urgent incident response.",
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

export default function ContactPage() {
  return (
    <div className="w-full py-12 sm:py-16 md:py-20 bg-background">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <ContactDetails />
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
