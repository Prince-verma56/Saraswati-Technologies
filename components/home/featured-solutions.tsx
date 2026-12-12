import { FEATURED_SOLUTIONS } from "@/data/mock/homepage-data"
import type { CatalogueProduct } from "@/data/catalogue/products-data"
import { readCatalogueProducts } from "@/lib/content/products"
import { getProductImage } from "@/data/catalogue/product-images"
import { FeaturedProductCard } from "@/components/home/featured-product-card"
import { TrustStrip } from "@/components/home/trust-strip"
import { HOME_FRAME_CLASS } from "@/components/home/home-frame"
import { cn } from "@/lib/utils"

/** S/4HANA, Business One, ECC and HANA: the first four curated featured entries. */
const SHOWCASE_SIZE = 4

interface ShowcaseItem {
  product: CatalogueProduct
  description: string
  image: string | null
  highlighted: boolean
}

/**
 * Order, featured state and the short card line come from the existing curated
 * `FEATURED_SOLUTIONS`; title, route and artwork come from the canonical catalogue
 * and its image mapping. No product data is duplicated here.
 */
function getShowcaseItems(catalogue: CatalogueProduct[]): ShowcaseItem[] {
  const bySlug = new Map(catalogue.map((product) => [product.slug, product]))
  return FEATURED_SOLUTIONS.flatMap((solution) => {
    const product = bySlug.get(solution.productSlug)
    return product
      ? [{
          product,
          description: solution.subtitle,
          image: getProductImage(product.slug),
          highlighted: Boolean(solution.isHighlighted),
        }]
      : []
  }).slice(0, SHOWCASE_SIZE)
}

/**
 * Featured SAP products, directly below the hero and part of the same first frame
 * on desktop. A shallow curved light panel overlaps the hero's lower edge, and the
 * "Platforms we host & support" dock floats on that boundary: right-aligned with the
 * cards on lg/xl (clear of the hero CTAs), centred over the cards column on 2xl
 * (beneath the building), centred on tablet/mobile.
 * Desktop: intro (≈30 %) beside four compact cards (≈70 %). Tablet: intro above,
 * four or two columns. Mobile: intro, then a native scroll-snap carousel that
 * shows one card with a preview of the next.
 */
/** Managed intro copy (Page Content › Home › Featured products). */
export interface FeaturedIntroContent {
  eyebrow: string
  headingLead: string
  headingTail: string
  description: string
}

export async function FeaturedSolutions({ content }: { content?: FeaturedIntroContent } = {}) {
  const headingLead = content?.headingLead ?? "Explore Our"
  const headingTail = content ? content.headingTail : "SAP Solutions"
  const items = getShowcaseItems(await readCatalogueProducts())

  return (
    <section data-showcase data-analytics-section="home.featured-products" data-analytics-label="Featured Products" aria-labelledby="solutions-heading" className="relative z-10 -mt-[var(--featured-overlap)]">
      <div data-showcase-curve aria-hidden="true" className="featured-curve pointer-events-none absolute inset-y-0 -left-[14%] -right-[14%] -z-10" />

      {/* Platforms dock, centred on the curve line (its own height is translated up by half). */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 -translate-y-1/2">
        <div
          className={cn(
            HOME_FRAME_CLASS,
            "flex justify-center lg:justify-end xl:grid xl:grid-cols-[minmax(0,26fr)_minmax(0,74fr)] xl:gap-8 2xl:gap-10"
          )}
        >
          <div className="pointer-events-auto flex w-full justify-center md:w-auto lg:justify-end xl:col-start-2 xl:w-full 2xl:justify-center">
            <TrustStrip />
          </div>
        </div>
      </div>

      <div
        className={cn(
          HOME_FRAME_CLASS,
          "pb-12 pt-[3.75rem] md:pb-14 md:pt-[3.5rem] lg:pb-[clamp(1.75rem,5.5svh,3.5rem)] lg:pt-[calc(1.625rem+clamp(0.625rem,1.6svh,1.25rem))] xl:pt-[calc(1.75rem+clamp(0.625rem,1.6svh,1.25rem))] 2xl:pt-[calc(1.875rem+clamp(0.625rem,1.6svh,1.25rem))]"
        )}
      >
        <div className="grid gap-6 md:gap-8 lg:gap-5 xl:grid-cols-[minmax(0,26fr)_minmax(0,74fr)] xl:items-center xl:gap-8 2xl:gap-10">
          {/* Intro */}
          <div className="lg:flex lg:items-end lg:justify-between lg:gap-10 xl:block">
            <div>
              <p data-showcase-text className="text-eyebrow text-primary">
                {content?.eyebrow ?? "Featured Products"}
              </p>
              <h2
                id="solutions-heading"
                data-showcase-heading
                className="text-section mt-3 text-ink lg:text-[clamp(1.625rem,min(0.85rem+1.3vw,4.6svh),2.5rem)]"
              >
                {headingLead}{" "}
                {headingTail && <span className="whitespace-nowrap">{headingTail}</span>}
              </h2>
            </div>
            <p
              data-showcase-text
              className="mt-3 max-w-[26rem] text-[15px] leading-relaxed text-body lg:mt-0 lg:max-w-[24rem] xl:mt-3 2xl:text-base"
            >
              {content?.description ?? "A complete ecosystem of SAP products to simplify, integrate and grow your business."}
            </p>
          </div>

          {/* Cards: carousel on mobile, grid from md. */}
          <ul
            aria-label="Featured SAP products"
            className={cn(
              "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
              "sm:-mx-8 sm:scroll-px-8 sm:px-8",
              "md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 md:pt-0 lg:grid-cols-4 lg:gap-3 xl:gap-3.5 2xl:gap-4"
            )}
          >
            {items.map(({ product, description, image, highlighted }) => (
              <li key={product.slug} data-showcase-card className="w-[74%] shrink-0 snap-start sm:w-[44%] md:w-auto">
                <FeaturedProductCard product={product} description={description} image={image} highlighted={highlighted} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
