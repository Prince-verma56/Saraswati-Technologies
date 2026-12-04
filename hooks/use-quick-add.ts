"use client"

import * as React from "react"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { CatalogueProduct } from "@/data/catalogue/products-data"

/**
 * Shared "Add to Bag" behaviour for every product card surface.
 *
 * Adds the product's standard published configuration, opens the drawer and
 * flies the card's artwork into the matching drawer thumbnail. The flight source
 * is `[data-product-image="<id>"]` inside `[data-product-card="<id>"]`. Prices
 * are never written into the bag: they are resolved from the published
 * catalogue whenever the bag is shown, and again on the server at checkout.
 */
export function useQuickAdd() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()

  return React.useCallback(
    (event: React.MouseEvent<HTMLElement>, product: CatalogueProduct) => {
      event.preventDefault()
      event.stopPropagation()

      const resolvedImage = getProductImage(product.slug) || product.image || product.visualUrl
      const targetLineId = generateLineId(product.id, undefined, product.deployment)

      addToCart({
        id: targetLineId,
        productId: product.id,
        productTitle: product.title,
        productSlug: product.slug,
        deploymentLabel: product.deployment,
        quantity: 1,
        currency: "INR",
        deliveryEstimate: "24-48 Business Hours",
        image: resolvedImage || undefined,
        category: product.category,
      })

      openCartDrawer()

      const toast = () => showCartToast({ title: product.title, quantity: 1 })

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
