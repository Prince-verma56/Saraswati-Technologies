"use client"

import * as React from "react"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { usePricingMap } from "@/components/providers/pricing-provider"
import { getProductImage } from "@/data/catalogue/product-images"
import { publishedTerms } from "@/lib/pricing/subscription"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { CatalogueProduct } from "@/data/catalogue/products-data"

/**
 * Shared "Add to Bag" behaviour for every product card surface.
 *
 * Adds the product's DEFAULT published configuration — the same one the product
 * page starts on — opens the drawer and flies the card's artwork into the
 * matching drawer thumbnail. The flight source is `[data-product-image="<id>"]`
 * inside `[data-product-card="<id>"]`. Prices are never written into the bag:
 * they are resolved from the published catalogue whenever the bag is shown, and
 * again on the server at checkout.
 *
 * The default matters for more than the price shown. A bag line is identified by
 * product + configuration + deployment, so adding with no configuration while
 * the product page adds with its first term produced two lines for one product.
 * Both entry points now resolve the same default, so one product stays one line.
 */
export function useQuickAdd() {
  const { addToCart, openCartDrawer, setLastAddedLineId } = useCommerce()
  const pricing = usePricingMap()
  const prefersReducedMotion = useReducedMotion()

  return React.useCallback(
    (event: React.MouseEvent<HTMLElement>, product: CatalogueProduct) => {
      event.preventDefault()
      event.stopPropagation()

      const resolvedImage = getProductImage(product.slug) || product.image || product.visualUrl

      // The product's own defaults, read from the published record — never
      // invented here, and identical to what the product page would send.
      const record = pricing[product.slug]
      const subscription = record?.subscription
      const sellsSubscription = Boolean(subscription?.enabled) && publishedTerms(subscription!).length > 0
      const variantLabel = sellsSubscription ? undefined : record?.variants[0]?.label
      const targetLineId = generateLineId(product.id, variantLabel, product.deployment)

      addToCart({
        id: targetLineId,
        productId: product.id,
        productTitle: product.title,
        productSlug: product.slug,
        deploymentLabel: product.deployment,
        variantLabel,
        quantity: 1,
        currency: "INR",
        deliveryEstimate: "24-48 Business Hours",
        image: resolvedImage || undefined,
        category: product.category,
        ...(sellsSubscription
          ? {
              subscription: {
                months: publishedTerms(subscription!)[0].months,
                users: subscription!.defaultUsers,
              },
            }
          : {}),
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
    [addToCart, openCartDrawer, setLastAddedLineId, prefersReducedMotion, pricing]
  )
}
