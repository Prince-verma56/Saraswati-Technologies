"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { ProductCard } from "@/components/catalogue/product-card"
import { EditorialCarousel } from "@/components/carousel/editorial-carousel"
import { useQuickAdd } from "@/hooks/use-quick-add"

interface ProductRelatedProps {
  products: CatalogueProduct[]
}

/** Related systems in the homepage product-card language, as a swipeable carousel. */
export function ProductRelated({ products }: ProductRelatedProps) {
  const onAdd = useQuickAdd()
  if (!products || products.length === 0) return null

  return (
    <section className="border-t border-border/80 pt-12" aria-labelledby="related-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p data-motion="softReveal" className="text-eyebrow text-primary">Related SAP environments</p>
          <h2 id="related-heading" data-motion="lines" className="text-section mt-3 text-ink">
            Complementary systems
          </h2>
          <p data-motion="softReveal" className="mt-2 text-sm text-body/80">
            From the same solution family or deployment model.
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex h-11 items-center gap-2 self-start rounded-full border border-border bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary sm:self-auto"
        >
          View full catalogue <ArrowUpRight className="size-4" />
        </Link>
      </div>
      <div className="mt-10">
        <EditorialCarousel
          label="Related SAP environments"
          revealSlides="cardRise"
          slideClassName="basis-[80%] sm:basis-[46%] lg:basis-[31%] xl:basis-[25%]"
        >
          {products.map((product, index) => (
            <ProductCard key={product.slug} product={product} onAdd={onAdd} index={index} />
          ))}
        </EditorialCarousel>
      </div>
    </section>
  )
}
