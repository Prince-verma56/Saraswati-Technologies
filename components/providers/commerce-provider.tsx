"use client"

import * as React from "react"
import type { CartItem, CartSubscription } from "@/types/cart"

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
}

interface CommerceContextValue {
  cart: CartItem[]
  addToCart: (item: AddToCartInput) => void
  removeFromCart: (itemIdOrProductId: string) => void
  updateVariant: (itemIdOrProductId: string, variantLabel: string) => void
  updateQuantity: (itemIdOrProductId: string, quantity: number) => void
  /** Changes a subscription line's term, user count or coupon in place. */
  updateSubscription: (lineId: string, patch: Partial<CartSubscription>) => void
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

/** One line per product + configuration + deployment. */
export function generateLineId(productId: string, variantLabel: string | undefined, deployment: string): string {
  const configuration = (variantLabel || "standard").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  return `${productId}-${configuration}-${deployment.toLowerCase().replace(/\s+/g, "-")}`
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
          // Ensure each item has a valid stable ID
          const normalized = parsed.map((item) => ({
            ...item,
            id: item.id || generateLineId(item.productId, item.variantLabel, item.deploymentLabel || "cloud"),
            currency: item.currency || "INR",
          }))
          setCart(normalized)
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
    const lineId = input.id || generateLineId(input.productId, input.variantLabel, deployment)
    const qtyToAdd = input.quantity && input.quantity > 0 ? input.quantity : 1

    // Mark line so its thumbnail starts hidden until the flight animation completes
    setLastAddedLineId(lineId)

    setCart((prev) => {
      // One product is one line. An exact configuration match is the normal
      // case; the fallback catches a bag saved before every entry point agreed
      // on the product's default, where the same product could sit on two lines
      // only because one of them carried no configuration at all.
      const exactIdx = prev.findIndex((i) => i.id === lineId)
      const existingIdx =
        exactIdx > -1
          ? exactIdx
          : input.variantLabel
            ? -1
            : prev.findIndex((i) => i.productId === input.productId && i.deploymentLabel === deployment)
      if (existingIdx > -1) {
        const updated = [...prev]
        // A subscription is replaced, not accumulated: adding "3 months for 4
        // users" over "1 month for 2 users" means the newer choice, never two
        // copies of the same entitlement.
        updated[existingIdx] = input.subscription
          ? { ...updated[existingIdx], subscription: input.subscription, quantity: 1 }
          : { ...updated[existingIdx], quantity: updated[existingIdx].quantity + qtyToAdd }
        return updated
      }

      // New distinct configuration line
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
    setCart((prev) => {
      const targetIdx = prev.findIndex(
        (i) => i.id === itemIdOrProductId || i.productId === itemIdOrProductId
      )
      if (targetIdx === -1) return prev

      const target = prev[targetIdx]
      const newLineId = generateLineId(target.productId, variantLabel, target.deploymentLabel)

      // Check if a line with this new configuration already exists
      const existingIdx = prev.findIndex((i) => i.id === newLineId && i.id !== target.id)
      if (existingIdx > -1) {
        // Merge quantities into that existing line and remove target
        const updated = [...prev]
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + target.quantity,
        }
        return updated.filter((_, idx) => idx !== targetIdx)
      }

      // Otherwise simply update the configuration and ID of the target
      const updated = [...prev]
      updated[targetIdx] = {
        ...target,
        id: newLineId,
        variantLabel,
      }
      return updated
    })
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
