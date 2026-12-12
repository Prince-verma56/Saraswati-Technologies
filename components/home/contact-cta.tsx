import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Mail, Phone } from "lucide-react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import { getCompanySettings } from "@/lib/content/site"
import { phoneHref } from "@/lib/content/contact-links"

/**
 * Closing conversion panel. The mountain horizon is an oversized layer scrubbed
 * against scroll (desktop only) inside a clip-revealed frame, so the scene drifts
 * while the copy stays fixed and legible on a deep navy wash.
 */
interface ContactCtaProps {
  eyebrow?: string
  title?: string
  description?: string
  ctaLabel?: string
  ctaHref?: string
}

export async function ContactCta({
  eyebrow = "Start your SAP project",
  title = "Ready to transform your SAP journey?",
  description = "Tell us about your landscape. We'll recommend a secure, scalable SAP environment and the support around it.",
  ctaLabel = "Get a quote",
  ctaHref = "/contact",
}: ContactCtaProps = {}) {
  const settings = await getCompanySettings()
  const primaryPhone = settings.primaryPhone

  return (
    <section data-analytics-section="home.contact" data-analytics-label="Contact" className="w-full pb-[clamp(4rem,2.75rem+4.2vw,7rem)]" aria-labelledby="cta-heading">
      <Container>
        <div
          data-motion="clipReveal"
          className="relative isolate flex min-h-[30rem] items-end overflow-hidden rounded-[2.25rem] bg-brand-night shadow-float sm:min-h-[32rem] lg:min-h-[34rem] lg:items-center"
        >
          <div data-motion="gentleParallax" data-parallax="16" aria-hidden="true" className="absolute inset-x-0 -inset-y-[12%] -z-20">
            <Image
              src="/images/cta/cta-mountains.png"
              alt=""
              fill
              sizes="(max-width: 1400px) 100vw, 1400px"
              className="object-cover object-[center_40%]"
            />
          </div>
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(7,21,47,0.94)_0%,rgba(7,21,47,0.78)_38%,rgba(12,28,80,0.25)_72%,rgba(12,28,80,0.05)_100%)]" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-brand-night/80 to-transparent lg:hidden" />

          <div className="w-full px-6 py-10 sm:px-12 sm:py-14 lg:px-16">
            <p className="text-eyebrow flex items-center gap-3 text-[#8fb6ff]">
              <span data-motion="softReveal" data-motion-delay="0.35">{eyebrow}</span>
            </p>
            <h2 id="cta-heading" data-motion="lines" data-motion-delay="0.4" className="mt-5 max-w-[16ch] text-[clamp(2.1rem,1.4rem+2.6vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.04em] text-white">
              {title}
            </h2>
            <p data-motion="softReveal" className="text-lead mt-5 max-w-lg text-white/75">
              {description}
            </p>

            <div data-motion="softReveal" data-motion-delay="0.6" className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                size="lg"
                className="group/cta h-13 gap-2.5 rounded-full bg-white px-8 text-[15px] font-bold text-brand-night shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:bg-white/90"
                render={<Link href={ctaHref} />}
              >
                {ctaLabel}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover/cta:translate-x-1" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-13 gap-2.5 rounded-full border-white/25 bg-white/10 px-7 text-[15px] font-semibold text-white backdrop-blur-md hover:border-white/60 hover:bg-white/15 hover:text-white"
                render={<a href={phoneHref(primaryPhone)} />}
              >
                <Phone className="size-4" />
                {primaryPhone}
              </Button>
            </div>

            <p data-motion="softReveal" className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/60">
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-400" />
                Support available 24×7×365
              </span>
              <span className="inline-flex items-center gap-2">
                <Mail aria-hidden="true" className="size-3.5" />
                <LineLink href={`mailto:${settings.supportEmail}`} className="transition-colors hover:text-white">
                  {settings.supportEmail}
                </LineLink>
              </span>
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}
