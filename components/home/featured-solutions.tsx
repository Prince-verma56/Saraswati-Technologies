"use client"

import * as React from "react"
import Link from "next/link"
import { ProductImage } from "@/components/media/product-image"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { ArrowRight, ArrowUpRight, ShoppingCart } from "lucide-react"
import { FEATURED_SOLUTIONS, FeaturedSolution } from "@/data/mock/homepage-data"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { cn } from "@/lib/utils"

export function FeaturedSolutions() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()

  const handleQuickAdd = (
    e: React.MouseEvent<HTMLButtonElement>,
    sol: FeaturedSolution
  ) => {
    e.preventDefault()
    e.stopPropagation()

    const catalogProduct = ALL_CATALOGUE_PRODUCTS.find(
      (p) => p.slug === sol.productSlug
    )
    if (!catalogProduct) return

    const resolvedImage =
      getProductImage(catalogProduct.slug) ||
      catalogProduct.image ||
      catalogProduct.visualUrl

    const targetLineId = generateLineId(
      catalogProduct.id,
      3,
      catalogProduct.deployment
    )

    addToCart({
      id: targetLineId,
      productId: catalogProduct.id,
      productTitle: catalogProduct.title,
      productSlug: catalogProduct.slug,
      deploymentLabel: catalogProduct.deployment,
      durationMonths: 3,
      quantity: 1,
      currency: "INR",
      deliveryEstimate: "24-48 Business Hours",
      image: resolvedImage || undefined,
      category: catalogProduct.category,
      pricingModel: "quote",
    })

    openCartDrawer()

    if (!prefersReducedMotion && typeof document !== "undefined") {
      const cardEl = e.currentTarget.closest(`[data-solution-card="${sol.id}"]`)
      const sourceEl =
        (cardEl?.querySelector(
          `[data-solution-image="${sol.id}"]`
        ) as HTMLElement | null) || (cardEl as HTMLElement | null)

      if (sourceEl) {
        flyToCartDrawer({
          sourceElement: sourceEl,
          targetLineId,
          imageSrc: resolvedImage || undefined,
          onBeforeFlight: () => {
            setLastAddedLineId(targetLineId)
          },
          onLand: () => {
            setLastAddedLineId(null)
            showCartToast({
              title: catalogProduct.title,
              durationMonths: 3,
              quantity: 1,
            })
          },
        })
      } else {
        setLastAddedLineId(null)
        showCartToast({
          title: catalogProduct.title,
          durationMonths: 3,
          quantity: 1,
        })
      }
    } else {
      setLastAddedLineId(null)
      showCartToast({
        title: catalogProduct.title,
        durationMonths: 3,
        quantity: 1,
      })
    }
  }

  return (
    <section className="w-full pt-6 sm:pt-8 pb-12 sm:pb-16" aria-labelledby="solutions-heading">
      <Container fluid className="px-4 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20 max-w-[1680px] mx-auto">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="text-xs font-bold tracking-widest text-primary uppercase">
                Our Solutions
              </span>
            </div>
            <h2
              data-motion="textLineReveal"
              id="solutions-heading"
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink tracking-tight"
            >
              A Complete SAP Ecosystem for Your Business
            </h2>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="self-start sm:self-auto gap-1.5 rounded-full border-border bg-white text-xs font-semibold hover:border-primary/40 hover:text-deep-blue shrink-0"
            render={<Link href="/products" />}
          >
            <span>View All Products</span>
            <ArrowUpRight className="size-3.5" />
          </Button>
        </div>

        {/* 5-Card Responsive Solutions Grid (horizontal snap scroll on mobile/tablet, 5-col grid on desktop) */}
        <div
          data-motion="staggerReveal"
          className="flex lg:grid lg:grid-cols-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 sm:-mx-8 sm:px-8 md:-mx-10 md:px-10 lg:mx-0 lg:px-0 lg:pb-0 no-scrollbar"
        >
          {FEATURED_SOLUTIONS.map((sol) => (
            <div
              key={sol.id}
              data-solution-card={sol.id}
              className={cn(
                "motion-sheen group relative flex flex-col justify-between p-5 rounded-2xl transition-[border-color,box-shadow] duration-200 outline-none select-none w-[78vw] max-w-[290px] sm:w-[270px] lg:w-auto shrink-0 snap-start",
                "hover:shadow-card",
                sol.isHighlighted
                  ? "bg-gradient-to-br from-[#0c1c50] via-[#1447ba] to-[#5a39e8] text-white shadow-card"
                  : "bg-white border border-border/80 shadow-xs hover:border-primary/40"
              )}
            >
              {/* Card Top: Existing Media Area */}
              <div
                data-solution-image={sol.id}
                className="relative w-full h-24 mb-3 flex items-center justify-center"
              >
                <ProductImage
                  slug={sol.productSlug}
                  src={sol.image || sol.visualUrl}
                  title={sol.title}
                  sizes="112px"
                  containerClassName="w-28 h-20"
                />
              </div>

              {/* Card Middle: Content */}
              <div className="space-y-1 mb-4 flex-1">
                <Link href={`/products/${sol.productSlug}`}>
                  <h3
                    className={cn(
                      "text-base font-bold tracking-tight hover:underline",
                      sol.isHighlighted
                        ? "text-white"
                        : "text-ink group-hover:text-deep-blue transition-colors"
                    )}
                  >
                    {sol.title}
                  </h3>
                </Link>
                <p
                  className={cn(
                    "text-xs leading-relaxed line-clamp-2",
                    sol.isHighlighted ? "text-white/80" : "text-muted-foreground"
                  )}
                >
                  {sol.subtitle}
                </p>
              </div>

              {/* Card Bottom: Navigation & Quick Add */}
              <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                <Link
                  href={`/products/${sol.productSlug}`}
                  className={cn(
                    "text-xs font-semibold inline-flex items-center gap-1 transition-colors",
                    sol.isHighlighted
                      ? "text-white/90 hover:text-white"
                      : "text-muted-foreground hover:text-deep-blue"
                  )}
                >
                  <span>Explore</span>
                  <ArrowRight className="size-3" />
                </Link>

                <button
                  type="button"
                  onClick={(e) => handleQuickAdd(e, sol)}
                  className={cn(
                    "size-7 rounded-full flex items-center justify-center transition-all shadow-xs",
                    sol.isHighlighted
                      ? "bg-white/20 hover:bg-white text-white hover:text-[#0c1c50]"
                      : "bg-primary/10 hover:bg-primary text-primary hover:text-white"
                  )}
                  aria-label={`Add ${sol.title} to bag`}
                  title="Add to Bag"
                >
                  <ShoppingCart className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
