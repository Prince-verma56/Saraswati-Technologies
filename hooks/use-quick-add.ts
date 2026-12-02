"use client"

import * as React from "react"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { CatalogueProduct } from "@/data/catalogue/products-data"

const DEFAULT_DURATION_MONTHS = 3

/**
 * Shared "Add to Bag" behaviour for every product card surface.
 *
 * Adds the default configuration (3 months, quote pricing), opens the drawer and
 * flies the card's artwork into the matching drawer thumbnail. The flight source
 * is `[data-product-image="<id>"]` inside `[data-product-card="<id>"]`.
 */
export function useQuickAdd() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()

  return React.useCallback(
    (event: React.MouseEvent<HTMLElement>, product: CatalogueProduct) => {
      event.preventDefault()
      event.stopPropagation()

      const resolvedImage = getProductImage(product.slug) || product.image || product.visualUrl
      const targetLineId = generateLineId(product.id, DEFAULT_DURATION_MONTHS, product.deployment)

      addToCart({
        id: targetLineId,
        productId: product.id,
        productTitle: product.title,
        productSlug: product.slug,
        deploymentLabel: product.deployment,
        durationMonths: DEFAULT_DURATION_MONTHS,
        quantity: 1,
        currency: "INR",
        deliveryEstimate: "24-48 Business Hours",
        image: resolvedImage || undefined,
        category: product.category,
        pricingModel: "quote",
      })

      openCartDrawer()

      const toast = () =>
        showCartToast({ title: product.title, durationMonths: DEFAULT_DURATION_MONTHS, quantity: 1 })

      const card = event.currentTarget.closest<HTMLElement>(`[data-product-card="${product.id}"]`)
      const source =
        card?.querySelector<HTMLElement>(`[data-product-image="${product.id}"]`) ?? card ?? null

      if (prefersReducedMotion || !source) {
        setLastAddedLineId(null)
        toast()
        return
      }

      flyToCartDrawer({
        sourceElement: source,
        targetLineId,
        imageSrc: resolvedImage || undefined,
        onBeforeFlight: () => setLastAddedLineId(targetLineId),
        onLand: () => {
          setLastAddedLineId(null)
          toast()
        },
      })
    },
    [addToCart, openCartDrawer, setLastAddedLineId, prefersReducedMotion]
  )
}
