"use client"

import * as React from "react"
import type { CartConfiguration, CartItem, CartSubscription } from "@/types/cart"

interface AddToCartInput {
  id?: string
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  /** A published configuration option, or empty for the single standard one. */
  variantLabel?: string
  currency?: string
  quantity?: number
  deliveryEstimate?: string
  image?: string
  category?: string
  subscription?: CartSubscription
  config?: CartConfiguration
  /**
   * True when the caller is submitting a configuration the customer has just
   * chosen (the product page's panel), so it replaces whatever the line held.
   * A plain "add this product" from a card leaves the existing configuration
   * alone and raises the instance count instead.
   */
  replaceConfiguration?: boolean
}

interface CommerceContextValue {
  cart: CartItem[]
  addToCart: (item: AddToCartInput) => void
  removeFromCart: (itemIdOrProductId: string) => void
  updateVariant: (itemIdOrProductId: string, variantLabel: string) => void
  updateQuantity: (itemIdOrProductId: string, quantity: number) => void
  /** Changes a subscription line's term, user count or coupon in place. */
  updateSubscription: (lineId: string, patch: Partial<CartSubscription>) => void
  /**
   * Re-configures a grid line in place: the duration, the user count or both.
   * The line's identity changes with its configuration, so this also merges
   * into an existing line when the new configuration already sits in the bag.
   */
  updateConfiguration: (lineId: string, config: CartConfiguration, variantLabel: string) => void
  clearCart: () => void
  cartCount: number
  favorites: string[] // slugs
  toggleFavorite: (slug: string) => void
  isFavorite: (slug: string) => boolean
  // Cart drawer controls
  isCartDrawerOpen: boolean
  setIsCartDrawerOpen: (open: boolean) => void
  openCartDrawer: () => void
  closeCartDrawer: () => void
  // Animation: ID of the item whose thumbnail should be hidden until the flight lands
  lastAddedLineId: string | null
  setLastAddedLineId: (id: string | null) => void
}

const CommerceContext = React.createContext<CommerceContextValue | null>(null)

const CART_STORAGE_KEY = "saraswati_cart_items_v3"
const FAVORITES_STORAGE_KEY = "saraswati_favorites_v1"

/**
 * One line per product. Full stop.
 *
 * The identity used to include the chosen configuration, so the same product
 * at two different terms became two rows — and adding it again from a card
 * made a third. A bag is a list of what you are buying, not of every way you
 * considered buying it: re-adding a product keeps the single line and
 * re-configuring it changes that line in place rather than opening another.
 *
 * Deployment stays in the key because it is a property of the product record,
 * not something a customer picks.
 */
export function generateLineId(productId: string, deployment: string): string {
  return `${productId}-${(deployment || "cloud").toLowerCase().replace(/\s+/g, "-")}`
}

/**
 * Collapses a stored bag to one line per product.
 *
 * Bags saved before the rule above can hold several rows for one product.
 * Their instance counts are added together and the first row's configuration
 * is kept, which is what someone looking at two rows of the same product would
 * expect to end up with.
 */
function collapseToOneLinePerProduct(items: CartItem[]): CartItem[] {
  const byProduct = new Map<string, CartItem>()
  for (const item of items) {
    const key = generateLineId(item.productId, item.deploymentLabel || "cloud")
    const existing = byProduct.get(key)
    if (existing) {
      byProduct.set(key, { ...existing, quantity: existing.quantity + item.quantity })
      continue
    }
    byProduct.set(key, { ...item, id: key })
  }
  return [...byProduct.values()]
}

export function CommerceProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = React.useState<CartItem[]>([])
  const [favorites, setFavorites] = React.useState<string[]>([])
  const [isLoaded, setIsLoaded] = React.useState(false)
  const [isCartDrawerOpen, setIsCartDrawerOpen] = React.useState(false)
  const [lastAddedLineId, setLastAddedLineId] = React.useState<string | null>(null)

  // Auto-clear lastAddedLineId after a fallback timeout so thumbnail is never stuck hidden
  React.useEffect(() => {
    if (!lastAddedLineId) return
    const timer = setTimeout(() => {
      setLastAddedLineId(null)
    }, 1800)
    return () => clearTimeout(timer)
  }, [lastAddedLineId])

  const openCartDrawer = React.useCallback(() => setIsCartDrawerOpen(true), [])
  const closeCartDrawer = React.useCallback(() => setIsCartDrawerOpen(false), [])

  // Load from localStorage on mount
  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const storedCart = localStorage.getItem(CART_STORAGE_KEY)
        if (storedCart) {
          const parsed = JSON.parse(storedCart) as CartItem[]
          // Re-key onto the current identity and fold away any duplicates a
          // bag saved under the old, configuration-bearing key is carrying.
          setCart(collapseToOneLinePerProduct(parsed.map((item) => ({ ...item, currency: item.currency || "INR" }))))
        }
        const storedFavs = localStorage.getItem(FAVORITES_STORAGE_KEY)
        if (storedFavs) {
          setFavorites(JSON.parse(storedFavs))
        }
      } catch {
        // Storage unparseable or restricted
      } finally {
        setIsLoaded(true)
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  // Persist cart
  React.useEffect(() => {
    if (!isLoaded) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // Storage unavailable
    }
  }, [cart, isLoaded])

  // Persist favorites
  React.useEffect(() => {
    if (!isLoaded) return
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites))
    } catch {
      // Storage unavailable
    }
  }, [favorites, isLoaded])

  const addToCart = React.useCallback((input: AddToCartInput) => {
    const deployment = input.deploymentLabel || "Cloud"
    const lineId = generateLineId(input.productId, deployment)
    const qtyToAdd = input.quantity && input.quantity > 0 ? input.quantity : 1

    // Mark line so its thumbnail starts hidden until the flight animation completes
    setLastAddedLineId(lineId)

    setCart((prev) => {
      // One product is one line: adding it again updates that line instead of
      // opening another. A fresh configuration replaces the old one, because
      // that is what the customer just chose; otherwise the instance count
      // goes up.
      const existingIdx = prev.findIndex((item) => item.id === lineId || item.productId === input.productId)
      if (existingIdx > -1) {
        const existing = prev[existingIdx]
        const updated = [...prev]
        updated[existingIdx] = input.replaceConfiguration
          ? {
              ...existing,
              id: lineId,
              variantLabel: input.variantLabel,
              config: input.config,
              subscription: input.subscription,
              quantity: qtyToAdd,
            }
          : { ...existing, id: lineId, quantity: existing.quantity + qtyToAdd }
        return updated
      }

      const newItem: CartItem = {
        id: lineId,
        productId: input.productId,
        productTitle: input.productTitle,
        productSlug: input.productSlug,
        deploymentLabel: deployment,
        variantLabel: input.variantLabel,
        quantity: qtyToAdd,
        currency: input.currency || "INR",
        deliveryEstimate: input.deliveryEstimate || "24-48 Business Hours",
        image: input.image,
        category: input.category,
        ...(input.subscription ? { subscription: input.subscription } : {}),
        ...(input.config ? { config: input.config } : {}),
      }
      return [...prev, newItem]
    })
  }, [])

  const removeFromCart = React.useCallback((itemIdOrProductId: string) => {
    setCart((prev) =>
      prev.filter((i) => i.id !== itemIdOrProductId && i.productId !== itemIdOrProductId)
    )
  }, [])

  const updateVariant = React.useCallback((itemIdOrProductId: string, variantLabel: string) => {
    // The line's identity no longer depends on its configuration, so changing
    // the configuration is a straight update — nothing to merge, nothing to
    // re-key.
    setCart((prev) =>
      prev.map((item) =>
        item.id === itemIdOrProductId || item.productId === itemIdOrProductId ? { ...item, variantLabel } : item
      )
    )
  }, [])

  const updateQuantity = React.useCallback((itemIdOrProductId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemIdOrProductId)
      return
    }
    setCart((prev) =>
      prev.map((i) =>
        i.id === itemIdOrProductId || i.productId === itemIdOrProductId
          ? { ...i, quantity }
          : i
      )
    )
  }, [removeFromCart])

  const updateConfiguration = React.useCallback((lineId: string, config: CartConfiguration, variantLabel: string) => {
    setCart((prev) => prev.map((item) => (item.id === lineId ? { ...item, config, variantLabel } : item)))
  }, [])

  const updateSubscription = React.useCallback((lineId: string, patch: Partial<CartSubscription>) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === lineId && item.subscription
          ? { ...item, quantity: 1, subscription: { ...item.subscription, ...patch } }
          : item
      )
    )
  }, [])

  const clearCart = React.useCallback(() => {
    setCart([])
  }, [])

  const toggleFavorite = React.useCallback((slug: string) => {
    setFavorites((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug)
      }
      return [...prev, slug]
    })
  }, [])

  const isFavorite = React.useCallback(
    (slug: string) => favorites.includes(slug),
    [favorites]
  )

  const cartCount = React.useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0)
  }, [cart])

  const value = React.useMemo<CommerceContextValue>(
    () => ({
      cart,
      addToCart,
      removeFromCart,
      updateVariant,
      updateQuantity,
      updateSubscription,
      updateConfiguration,
      clearCart,
      cartCount,
      favorites,
      toggleFavorite,
      isFavorite,
      isCartDrawerOpen,
      setIsCartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      lastAddedLineId,
      setLastAddedLineId,
    }),
    [
      cart,
      addToCart,
      removeFromCart,
      updateVariant,
      updateQuantity,
      updateSubscription,
      updateConfiguration,
      clearCart,
      cartCount,
      favorites,
      toggleFavorite,
      isFavorite,
      isCartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      lastAddedLineId,
    ]
  )

  return <CommerceContext.Provider value={value}>{children}</CommerceContext.Provider>
}

export function useCommerce() {
  const context = React.useContext(CommerceContext)
  if (!context) {
    throw new Error("useCommerce must be used within a CommerceProvider")
  }
  return context
}
