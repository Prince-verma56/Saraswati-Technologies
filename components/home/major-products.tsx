"use client"

import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { ProductCard } from "@/components/catalogue/product-card"
import { HOME_FRAME_CLASS } from "@/components/home/home-frame"
import { useQuickAdd } from "@/hooks/use-quick-add"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { useCatalogue } from "@/components/providers/catalogue-provider"
import { cn } from "@/lib/utils"

/**
 * Curated order of major platforms. Every slug references an existing record in
 * the canonical catalogue; titles, descriptions, categories and artwork all come
 * from that dataset — nothing is invented here. The four featured-showcase
 * products (S/4HANA, Business One, ECC, HANA) are deliberately not repeated.
 */
const MAJOR_PRODUCT_SLUGS = [
  "sap-bi-bw-7-5-on-hana",
  "sap-s-4hana-mdg",
  "sap-pi-po7-5-with-ecc",
  "sap-btp-starter-package",
  "sap-ibp-with-cpi-ds-s-4hana",
  "sap-sac-bi-planning-with-s-4hana-2025",
  "sap-success-factor-business-package",
  "sap-solution-manager-7-2-sps17-with-hana-db",
] as const

/**
 * The curated list, resolved against whatever is published.
 *
 * The selection stays a deliberate editorial choice; only the records behind
 * it are live, so a slug that is unpublished drops out instead of rendering a
 * card that leads to a 404.
 */
function getMajorProducts(catalogue: CatalogueProduct[]): CatalogueProduct[] {
  const bySlug = new Map(catalogue.map((product) => [product.slug, product]))
  return MAJOR_PRODUCT_SLUGS.flatMap((slug) => {
    const product = bySlug.get(slug)
    return product ? [product] : []
  })
}

/**
 * Major SAP Products: the discovery layer between the four featured solutions
 * and the full searchable catalogue. Eight verified platforms on a compact grid
 * (carousel on phones), on a soft blue-lavender atmospheric surface.
 *
 * The cards are the site's one product card, numbered and tagged by solution
 * family — the catalogue and this grid are the same design system, down to the
 * hover fill.
 */
export function MajorProducts() {
  const onAdd = useQuickAdd()
  const catalogue = useCatalogue()
  const products = getMajorProducts(catalogue)
  if (products.length === 0) return null

  return (
    <section data-analytics-section="home.major-platforms" data-analytics-label="Major SAP Platforms" aria-labelledby="major-products-heading" className="major-products-surface relative w-full overflow-hidden">
      <div className={cn(HOME_FRAME_CLASS, "relative py-14 md:py-16 lg:py-20")}>
        {/* Flagship centered editorial introduction: large confident display
            typography over one soft blue-violet light, a lead with a controlled
            measure, then a compact CTA pill. */}
        <div className="relative mx-auto max-w-4xl text-center">
          <span aria-hidden="true" className="major-heading-light" />
          <p data-motion="softReveal" className="text-eyebrow relative text-primary">
            Major SAP Platforms
          </p>
          <h2
            id="major-products-heading"
            data-motion="lines"
            className="relative mt-5 text-[clamp(2.375rem,5vw,4.25rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink"
          >
            Explore the <span className="bg-gradient-to-r from-primary to-brand-violet bg-clip-text text-transparent">SAP Systems</span>
            <span className="block">Behind Your Business.</span>
          </h2>
          <p data-motion="softReveal" data-motion-delay="0.15" className="text-lead relative mx-auto mt-5 max-w-2xl">
            Enterprise platforms, business applications and specialised SAP environments supported by Saraswati Technologies.
          </p>
          <div data-motion="softReveal" data-motion-delay="0.25" className="relative mt-8 flex justify-center">
            <Link
              href="/products"
              className="group inline-flex h-11 items-center gap-2 rounded-full border border-ink/15 bg-white/80 px-5 text-sm font-bold text-ink transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              View all SAP products
              <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0" />
            </Link>
          </div>
        </div>

        {/* Phones: snap carousel with a preview of the next card. md+: grid. */}
        <ul
          aria-label="Major SAP platforms"
          data-motion="staggerReveal"
          className={cn(
            "-mx-5 mt-12 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            "sm:-mx-8 sm:scroll-px-8 sm:px-8",
            "md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4 xl:gap-5"
          )}
        >
          {products.map((product, index) => (
            <li key={product.slug} className="w-[78%] shrink-0 snap-start sm:w-[46%] md:w-auto">
              <ProductCard
                product={product}
                index={index}
                badge="category"
                onAdd={onAdd}
                imageSizes="(min-width: 1280px) 200px, (min-width: 768px) 26vw, 56vw"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
