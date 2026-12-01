"use client"

import * as React from "react"
import Link from "next/link"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductBySlug } from "@/data/catalogue/products-repository"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { ProductImage } from "@/components/media/product-image"
import { Button } from "@/components/ui/button"
import { Heart, ShoppingCart, Trash2, ArrowRight } from "lucide-react"

export function AccountFavorites() {
  const { favorites, toggleFavorite, addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()

  const favoritedProducts = React.useMemo(() => {
    return favorites
      .map((slug) => getProductBySlug(slug))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
  }, [favorites])

  if (favoritedProducts.length === 0) {
    return (
      <div className="p-12 sm:p-16 rounded-3xl bg-white border border-border/80 shadow-2xs text-center space-y-4">
        <div className="size-16 mx-auto rounded-full bg-surface-soft flex items-center justify-center text-muted-foreground">
          <Heart className="size-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">No Saved SAP Systems Yet</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            You haven&apos;t bookmarked any SAP environments. Explore our catalogue of 50+ cloud and on-premises configurations to save systems for quick access.
          </p>
        </div>
        <Button
          size="sm"
          className="text-xs font-bold gap-2"
          render={<Link href="/products" />}
        >
          <span>Explore Product Catalogue</span>
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5 text-left">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-ink">Saved Systems & Architectures</h3>
          <p className="text-xs text-muted-foreground">
            {favoritedProducts.length} SAP environment{favoritedProducts.length > 1 ? "s" : ""} bookmarked in your session.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-xs font-semibold"
          render={<Link href="/products" />}
        >
          Add More Systems
        </Button>
      </div>

      <div data-motion="staggerReveal" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {favoritedProducts.map((product) => (
          <div
            key={product.id}
            data-favorite-card={product.id}
            className="p-5 rounded-2xl bg-white border border-border/80 shadow-2xs flex flex-col justify-between space-y-4 hover:border-primary/40 transition-all"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-extrabold tracking-tight">
                  SAP
                </span>
                <span className="text-[10px] font-medium text-muted-foreground bg-surface-soft px-2 py-0.5 rounded-full">
                  {product.deployment}
                </span>
              </div>

              <div
                data-favorite-image={product.id}
                className="relative w-full h-18 flex items-center justify-center mb-3"
              >
                <ProductImage
                  slug={product.slug}
                  src={product.image || product.visualUrl}
                  title={product.title}
                  category={product.category}
                />
              </div>

              <Link href={`/products/${product.slug}`}>
                <h4 className="text-xs sm:text-sm font-bold text-ink hover:text-deep-blue transition-colors line-clamp-1">
                  {product.title}
                </h4>
              </Link>
              <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-snug">
                {product.shortDescription}
              </p>
            </div>

            <div className="pt-3 border-t border-border/60 flex items-center gap-2">
              <Button
                size="sm"
                className="w-full text-xs font-bold gap-1.5 h-8"
                onClick={(e) => {
                  const resolvedImage =
                    getProductImage(product.slug) ||
                    product.image ||
                    product.visualUrl
                  const targetLineId = generateLineId(
                    product.id,
                    3,
                    product.deployment
                  )

                  addToCart({
                    id: targetLineId,
                    productId: product.id,
                    productTitle: product.title,
                    productSlug: product.slug,
                    deploymentLabel: product.deployment,
                    durationMonths: 3,
                    quantity: 1,
                    currency: "INR",
                    deliveryEstimate: "24-48 Business Hours",
                    image: resolvedImage || undefined,
                    category: product.category,
                    pricingModel: "quote",
                  })

                  openCartDrawer()

                  if (!prefersReducedMotion && typeof document !== "undefined") {
                    const cardEl = e.currentTarget.closest(
                      `[data-favorite-card="${product.id}"]`
                    )
                    const sourceEl =
                      (cardEl?.querySelector(
                        `[data-favorite-image="${product.id}"]`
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
                            title: product.title,
                            durationMonths: 3,
                            quantity: 1,
                          })
                        },
                      })
                    } else {
                      setLastAddedLineId(null)
                      showCartToast({
                        title: product.title,
                        durationMonths: 3,
                        quantity: 1,
                      })
                    }
                  } else {
                    setLastAddedLineId(null)
                    showCartToast({
                      title: product.title,
                      durationMonths: 3,
                      quantity: 1,
                    })
                  }
                }}
              >
                <ShoppingCart className="size-3.5" />
                <span>Add to Bag</span>
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="size-8 p-0 shrink-0 text-muted-foreground hover:text-destructive hover:border-destructive/30"
                onClick={() => toggleFavorite(product.slug)}
                aria-label={`Remove ${product.title} from favorites`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
