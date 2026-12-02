"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { ArrowUpRight, Plus } from "lucide-react"
import { Container } from "@/components/layout/container"
import { SectionHeading } from "@/components/layout/section-heading"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { Button } from "@/components/ui/button"
import { FEATURED_SOLUTIONS } from "@/data/mock/homepage-data"
import { ALL_CATALOGUE_PRODUCTS, type CatalogueProduct } from "@/data/catalogue/products-data"
import { getProductImage } from "@/data/catalogue/product-images"
import { useQuickAdd } from "@/hooks/use-quick-add"
import { cn } from "@/lib/utils"

/** Additional catalogue systems flagged `featured` in the verified product data. */
const EXTRA_FEATURED_SLUGS = [
  "sap-s-4hana-mdg",
  "sap-btp-starter-package",
  "sap-pi-po7-5-with-ecc",
  "sap-sac-bi-planning-with-s-4hana-2025",
  "sap-success-factor-ecp",
]

type SolutionSlide = {
  product: CatalogueProduct
  title: string
  subtitle: string
  highlighted: boolean
}

function buildSlides(): SolutionSlide[] {
  const bySlug = new Map(ALL_CATALOGUE_PRODUCTS.map((product) => [product.slug, product]))
  const curated = FEATURED_SOLUTIONS.flatMap((solution) => {
    const product = bySlug.get(solution.productSlug)
    return product
      ? [{ product, title: solution.title, subtitle: solution.subtitle, highlighted: Boolean(solution.isHighlighted) }]
      : []
  })
  const extra = EXTRA_FEATURED_SLUGS.flatMap((slug) => {
    const product = bySlug.get(slug)
    return product?.featured
      ? [{ product, title: product.title, subtitle: product.shortDescription, highlighted: false }]
      : []
  })
  return [...curated, ...extra]
}

function SolutionCard({ slide, index, onAdd }: { slide: SolutionSlide; index: number; onAdd: ReturnType<typeof useQuickAdd> }) {
  const { product, highlighted } = slide
  const image = getProductImage(product.slug)
  const href = `/products/${product.slug}`

  return (
    <article
      data-product-card={product.id}
      className={cn(
        "group relative flex h-full min-h-[27rem] flex-col overflow-hidden rounded-[1.75rem] p-5 transition-[box-shadow,border-color,transform] duration-500 sm:p-6",
        "hover:-translate-y-1.5",
        highlighted
          ? "bg-[radial-gradient(120%_90%_at_80%_0%,#3d62f5_0%,#1640b8_38%,#0c1c50_100%)] text-white shadow-[0_30px_60px_-30px_rgba(12,28,80,0.8)]"
          : "border border-[#d5e0f6] bg-[linear-gradient(180deg,#e9effd_0%,#f1f5fe_100%)] hover:border-primary/35 hover:shadow-float"
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn("font-mono text-xs font-semibold tabular-nums", highlighted ? "text-white/60" : "text-muted-foreground")}>
          {String(index + 1).padStart(2, "0")}
        </span>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]",
            highlighted ? "bg-white/12 text-white ring-1 ring-white/20" : "bg-brand-mist text-deep-blue ring-1 ring-primary/10"
          )}
        >
          {product.deployment}
        </span>
      </div>

      {/* Product art on an arch stage */}
      <div data-product-image={product.id} className="product-stage relative mx-auto mt-4 aspect-[1/0.92] w-full">
        <span aria-hidden="true" className={cn("product-arch", highlighted && "product-arch--dark")} />
        <span aria-hidden="true" className="product-floor" />
        {image && (
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 640px) 70vw, 280px"
            className="product-art-img object-contain p-[12%] drop-shadow-[0_24px_24px_rgba(16,43,117,0.22)]"
          />
        )}
      </div>

      <div className="mt-5 flex flex-1 flex-col">
        <p className={cn("text-[11px] font-semibold uppercase tracking-[0.14em]", highlighted ? "text-white/60" : "text-primary")}>
          {product.category}
        </p>
        <h3 className={cn("mt-2 text-xl font-bold leading-tight tracking-[-0.02em]", highlighted ? "text-white" : "text-ink")}>
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {slide.title}
          </Link>
        </h3>
        <p className={cn("mt-2 line-clamp-2 text-sm leading-relaxed", highlighted ? "text-white/80" : "text-body/90")}>
          {slide.subtitle}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <button
            type="button"
            onClick={(event) => onAdd(event, product)}
            aria-label={`Add ${slide.title} to bag`}
            className={cn(
              "relative z-10 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-[background-color,color,transform] duration-300 active:scale-95",
              highlighted ? "bg-white/12 text-white ring-1 ring-white/20 hover:bg-white hover:text-brand-navy" : "bg-white text-ink shadow-[0_1px_2px_rgba(16,43,117,0.08)] hover:bg-primary hover:text-white"
            )}
          >
            <Plus className="size-3.5" strokeWidth={2.5} />
            Add to bag
          </button>
          <span
            aria-hidden="true"
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-500 group-hover:rotate-45",
              highlighted ? "bg-white text-brand-navy" : "bg-ink text-white group-hover:bg-primary"
            )}
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  )
}

export function FeaturedSolutions() {
  const onAdd = useQuickAdd()
  const slides = React.useMemo(() => buildSlides(), [])

  return (
    <section className="section-y w-full overflow-hidden" aria-labelledby="solutions-heading">
      <Container>
        <SectionHeading
          eyebrow="Our Solutions"
          id="solutions-heading"
          title="A complete SAP ecosystem for your business"
          description="Flagship SAP systems we provision and support — from ERP cores and in-memory databases to analytics, integration and HR."
          actions={
            <Button
              variant="outline"
              className="h-11 gap-2 rounded-full border-border bg-white px-5 text-sm font-semibold hover:border-primary/40 hover:text-deep-blue"
              render={<Link href="/products" />}
            >
              View all products
              <ArrowUpRight className="size-4" />
            </Button>
          }
        />

        <div className="mt-10 sm:mt-14">
          <EditorialCarousel
            label="Featured SAP solutions"
            revealSlides="cardRise"
            slideClassName="basis-[84%] sm:basis-[48%] lg:basis-[32%] xl:basis-[25%]"
          >
            {[
              ...slides.map((slide, index) => (
                <SolutionCard key={slide.product.slug} slide={slide} index={index} onAdd={onAdd} />
              )),
              <Link
                key="all"
                href="/products"
                className="group flex h-full min-h-[27rem] flex-col items-center justify-center gap-5 rounded-[1.75rem] border border-dashed border-primary/30 bg-brand-mist/60 p-8 text-center transition-colors duration-300 hover:border-primary hover:bg-white"
              >
                <span className="flex size-16 items-center justify-center rounded-full bg-ink text-white transition-[transform,background-color] duration-500 group-hover:rotate-90 group-hover:bg-primary">
                  <Plus className="size-6" />
                </span>
                <span className="text-xl font-bold tracking-[-0.02em] text-ink">
                  Browse all {ALL_CATALOGUE_PRODUCTS.length} SAP systems
                </span>
                <span className="text-sm text-body/80">Cloud and on-premises environments in the full catalogue.</span>
              </Link>,
            ]}
          </EditorialCarousel>
        </div>
      </Container>
    </section>
  )
}
