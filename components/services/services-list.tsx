import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { ServicesIndex } from "@/components/services/services-index"
import { servicePriceDisplay } from "@/lib/pricing/format"
import { cn } from "@/lib/utils"

import type { ServiceChapter } from "@/content/services"

function Deliverables({ items, dark = false }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-sm leading-relaxed">
          <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", dark ? "bg-white/15 text-white" : "bg-primary/10 text-primary")}>
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className={dark ? "text-white/80" : "text-body"}>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function ChapterHeader({ service, index, total, dark = false }: { service: ServiceChapter; index: number; total: number; dark?: boolean }) {
  return (
    <div>
      <p className={cn("font-mono text-xs font-semibold", dark ? "text-[#8fb6ff]" : "text-primary")}>
        {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </p>
      <h3 data-motion="lines" className={cn("text-subsection mt-3", dark ? "text-white" : "text-ink")}>
        {service.title}
      </h3>
      <p className={cn("mt-3 max-w-xl text-[15px] leading-relaxed", dark ? "text-white/70" : "text-body")}>{service.summary}</p>
    </div>
  )
}

/**
 * Commercial line for a service. The company publishes no fixed service fee, so
 * unless an administrator has verified and enabled one this reads as an invitation
 * to enquire rather than as a number.
 */
function ServicePriceLine({ service, dark = false }: { service: ServiceChapter; dark?: boolean }) {
  const display = servicePriceDisplay(service.pricing)
  return (
    <div className={cn("mt-6 rounded-2xl px-4 py-3", dark ? "bg-white/10" : "bg-brand-mist/80")}>
      {display.hasAmount ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            {display.prefix && <span className={cn("text-[12px] font-semibold", dark ? "text-white/70" : "text-body/70")}>{display.prefix}</span>}
            <span className={cn("text-[1.375rem] font-bold tracking-[-0.03em] tabular-nums", dark ? "text-white" : "text-ink")}>{display.amount}</span>
            {display.period && <span className={cn("text-[12px] font-medium", dark ? "text-white/70" : "text-body/70")}>{display.period}</span>}
          </p>
          {display.tax && <p className={cn("mt-0.5 text-[11.5px]", dark ? "text-white/65" : "text-body/70")}>{display.tax}</p>}
        </>
      ) : (
        <p className={cn("text-[14px] font-bold", dark ? "text-white" : "text-ink")}>{display.callToAction}</p>
      )}
      <p className={cn("mt-1 text-[12px] leading-relaxed", dark ? "text-white/70" : "text-body/80")}>
        {service.pricing?.pricingDescription ||
          "Scoped to your landscape — tell us the systems you run and we will confirm the commercials."}
      </p>
    </div>
  )
}

function EnquireLink({ id, detailHref, dark = false }: { id: string; detailHref?: string; dark?: boolean }) {
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
      <Link
        href={`/contact?service=${encodeURIComponent(id)}`}
        className={cn("group inline-flex items-center gap-2 text-sm font-bold", dark ? "text-white" : "text-ink hover:text-primary")}
      >
        Discuss this service
        <span className={cn("flex size-8 items-center justify-center rounded-full transition-[background-color,transform] duration-300 group-hover:translate-x-0.5", dark ? "bg-white text-brand-night" : "bg-ink text-white group-hover:bg-primary")}>
          <ArrowRight className="size-3.5" />
        </span>
      </Link>
      {detailHref && (
        <Link
          href={detailHref}
          className={cn("text-sm font-semibold underline decoration-current/30 underline-offset-4 transition-colors", dark ? "text-white/80 hover:text-white" : "text-body hover:text-primary")}
        >
          Service details
        </Link>
      )}
    </div>
  )
}

function Chapter({ service, index, total }: { service: ServiceChapter; index: number; total: number }) {
  const media = (className: string, sizes: string) => (
    <div data-motion="clipReveal" className={cn("relative overflow-hidden rounded-[1.5rem] bg-brand-mist", className)}>
      <Image src={service.visual} alt={service.visualAlt} fill sizes={sizes} className="object-cover" />
    </div>
  )

  if (service.layout === "feature") {
    return (
      <div>
        {media("aspect-[16/8]", "(max-width: 1024px) 100vw, 60vw")}
        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ChapterHeader service={service} index={index} total={total} />
          <div className="xl:pt-8">
            <Deliverables items={service.deliverables} />
            <ServicePriceLine service={service} />
            <EnquireLink id={service.id} detailHref={service.detailHref} />
          </div>
        </div>
      </div>
    )
  }

  if (service.layout === "process" && service.steps) {
    return (
      <div className="surface-card rounded-[1.75rem] p-6 sm:p-8">
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_12rem]">
          <ChapterHeader service={service} index={index} total={total} />
          {media("hidden aspect-square md:block", "12rem")}
        </div>
        <ol data-motion="staggerReveal" className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
          {service.steps.map((step, stepIndex) => (
            <li key={step.title} className="relative rounded-2xl bg-brand-mist/80 p-4">
              <span className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-bold text-white">
                  {stepIndex + 1}
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-primary/40 to-transparent" />
              </span>
              <span className="mt-3 block text-[15px] font-bold text-ink">{step.title}</span>
              <span className="mt-1 block text-[13px] leading-relaxed text-body/90">{step.text}</span>
            </li>
          ))}
        </ol>
        <ServicePriceLine service={service} />
        <EnquireLink id={service.id} detailHref={service.detailHref} />
      </div>
    )
  }

  if (service.layout === "spec") {
    return (
      <div className="relative overflow-hidden rounded-[1.75rem] bg-brand-night p-6 sm:p-8">
        <div aria-hidden="true" className="absolute -right-20 -top-20 size-80 rounded-full bg-[radial-gradient(closest-side,rgba(23,107,255,0.35),transparent)]" />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div>
            <ChapterHeader service={service} index={index} total={total} dark />
            <div className="mt-8">
              <Deliverables items={service.deliverables} dark />
            </div>
            <ServicePriceLine service={service} dark />
            <EnquireLink id={service.id} detailHref={service.detailHref} dark />
          </div>
          {media("aspect-[4/5] lg:aspect-auto lg:h-full", "(max-width: 1024px) 100vw, 14rem")}
        </div>
      </div>
    )
  }

  const reverse = service.layout === "split-reverse"
  return (
    <div className="grid items-center gap-8 md:grid-cols-2">
      <div className={cn(reverse && "md:order-2")}>{media("aspect-[4/3.4]", "(max-width: 768px) 100vw, 30vw")}</div>
      <div>
        <ChapterHeader service={service} index={index} total={total} />
        <div className="mt-6">
          <Deliverables items={service.deliverables} />
        </div>
        <ServicePriceLine service={service} />
        <EnquireLink id={service.id} detailHref={service.detailHref} />
      </div>
    </div>
  )
}

const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"]

/** Service chapters come from the published Services module (or the built-in list without a database). */
export function ServicesList({ chapters }: { chapters: ServiceChapter[] }) {
  const countWord = COUNT_WORDS[chapters.length] ?? String(chapters.length)
  return (
    <section className="section-y" aria-labelledby="services-scope-heading">
      <Container>
        <SectionHeading
          eyebrow="Operational scope"
          id="services-scope-heading"
          title="What our Basis team takes care of"
          description={`${countWord} area${chapters.length === 1 ? "" : "s"} of technical work, delivered for the SAP systems we host for you.`}
        />

        <div className="mt-12 grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-14">
          <aside className="sticky top-24 hidden self-start lg:block">
            <ServicesIndex items={chapters.map(({ id, label }) => ({ id, label }))} />
          </aside>
          <div className="min-w-0 space-y-16 sm:space-y-20">
            {chapters.map((service, index) => (
              <article key={service.id} id={service.id} className="scroll-mt-28">
                <Chapter service={service} index={index} total={chapters.length} />
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
