import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import type * as React from "react"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { toParagraphs } from "@/lib/cms/fields"
import type { ResolvedImage } from "@/lib/content/media"
import { cn } from "@/lib/utils"

/**
 * Shared building blocks for CMS-driven public pages (service detail, case
 * studies, careers, industries). They reuse the masthead, card and typography
 * conventions of /services and /about so new pages look native to the site.
 */

export function EditorialMasthead({
  eyebrow,
  title,
  description,
  image,
  children,
  backHref,
  backLabel,
}: {
  eyebrow?: string
  title: string
  description?: string
  image?: ResolvedImage | null
  children?: React.ReactNode
  backHref?: string
  backLabel?: string
}) {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-brand-mist/80 to-background pb-14 pt-14 sm:pt-16 lg:pb-16 lg:pt-20">
      <div aria-hidden="true" className="nf-grid absolute inset-0 opacity-60" />
      <Container className="relative">
        {backHref && (
          <Link href={backHref} className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary">
            <ArrowRight aria-hidden="true" className="size-3.5 rotate-180" />
            {backLabel}
          </Link>
        )}
        <div className={cn("grid items-center gap-10 lg:gap-14", image && "lg:grid-cols-12")}>
          <div className={cn(image && "lg:col-span-7")}>
            {eyebrow && <p className="text-eyebrow mb-5 flex items-center gap-2.5 text-primary">{eyebrow}</p>}
            <h1 data-motion="lines" className="text-masthead max-w-[20ch] text-ink">
              {title}
            </h1>
            {description && (
              <p data-motion="softReveal" className="text-lead mt-6 max-w-xl text-body">
                {description}
              </p>
            )}
            {children && (
              <div data-motion="softReveal" className="mt-8">
                {children}
              </div>
            )}
          </div>
          {image && (
            <div className="relative lg:col-span-5">
              <div data-motion="clipReveal" className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-brand-mist shadow-float">
                <Image src={image.src} alt={image.alt} fill loading="eager" unoptimized={image.unoptimized} sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-night/40 to-transparent" />
              </div>
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}

/** Plain-text paragraphs (blank lines separate them). Never renders HTML. */
export function Prose({ text, className }: { text: string; className?: string }) {
  const paragraphs = toParagraphs(text)
  if (paragraphs.length === 0) return null
  return (
    <div className={cn("space-y-4 text-[15px] leading-relaxed text-body", className)}>
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  )
}

export function ContentBlock({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 rounded-[1.75rem] border border-border/80 bg-white p-6 sm:p-8">
      <h2 data-motion="lines" className="text-subsection text-ink">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="flex items-start gap-3 text-sm leading-relaxed">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className="text-body">{item}</span>
        </li>
      ))}
    </ul>
  )
}

export function NumberedSteps({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ol data-motion="staggerReveal" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((step, index) => (
        <li key={`${index}-${step.title}`} className="relative rounded-2xl bg-brand-mist/80 p-4">
          <span className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-bold text-white">{index + 1}</span>
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-primary/40 to-transparent" />
          </span>
          <span className="mt-3 block text-[15px] font-bold text-ink">{step.title}</span>
          {step.text && <span className="mt-1 block text-[13px] leading-relaxed text-body/90">{step.text}</span>}
        </li>
      ))}
    </ol>
  )
}

export function Gallery({ items }: { items: { image: ResolvedImage; caption: string }[] }) {
  if (items.length === 0) return null
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => (
        <li key={`${index}-${item.image.src}`}>
          <figure>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-brand-mist">
              <Image src={item.image.src} alt={item.image.alt} fill unoptimized={item.image.unoptimized} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
            </div>
            {item.caption && <figcaption className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.caption}</figcaption>}
          </figure>
        </li>
      ))}
    </ul>
  )
}

export function EnquiryButton({ href, label }: { href: string; label: string }) {
  return (
    <Button size="lg" className="group h-12 gap-2 rounded-full bg-ink px-7 text-sm font-bold text-white hover:bg-primary" render={<Link href={href} />}>
      {label}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </Button>
  )
}

/** Compact facts row used under mastheads (category, location, deadline …). */
export function FactRow({ items }: { items: { label: string; value: string }[] }) {
  const visible = items.filter((item) => item.value)
  if (visible.length === 0) return null
  return (
    <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 sm:grid-cols-4">
      {visible.map((item) => (
        <div key={item.label} className="bg-white px-4 py-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 text-sm font-bold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
