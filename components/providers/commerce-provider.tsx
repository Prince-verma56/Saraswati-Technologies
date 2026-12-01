"use client"

import * as React from "react"
import type { CartItem } from "@/types/cart"

interface AddToCartInput {
  id?: string
  productId: string
  productTitle: string
  productSlug: string
  deploymentLabel: string
  durationMonths?: number
  unitPrice?: number
  currency?: string
  quantity?: number
  deliveryEstimate?: string
  image?: string
  category?: string
  pricingModel?: "quote" | "fixed" | "subscription"
}

interface CommerceContextValue {
  cart: CartItem[]
  addToCart: (item: AddToCartInput) => void
  removeFromCart: (itemIdOrProductId: string) => void
  updateDuration: (itemIdOrProductId: string, months: number) => void
  updateQuantity: (itemIdOrProductId: string, quantity: number) => void
  clearCart: () => void
  cartCount: number
  cartSubtotal: number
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

const CART_STORAGE_KEY = "saraswati_cart_items_v2"
const FAVORITES_STORAGE_KEY = "saraswati_favorites_v1"

export function generateLineId(productId: string, duration: number, deployment: string): string {
  return `${productId}-${duration}mo-${deployment.toLowerCase().replace(/\s+/g, "-")}`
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
            id: item.id || generateLineId(item.productId, item.durationMonths || 1, item.deploymentLabel || "cloud"),
            durationMonths: item.durationMonths || 1,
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
    const duration = input.durationMonths ?? 3
    const deployment = input.deploymentLabel || "Cloud"
    const lineId = input.id || generateLineId(input.productId, duration, deployment)
    const qtyToAdd = input.quantity && input.quantity > 0 ? input.quantity : 1

    // Mark line so its thumbnail starts hidden until the flight animation completes
    setLastAddedLineId(lineId)

    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.id === lineId)
      if (existingIdx > -1) {
        // Exact configuration already exists: increment its quantity
        const updated = [...prev]
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + qtyToAdd,
        }
        return updated
      }

      // New distinct configuration line
      const newItem: CartItem = {
        id: lineId,
        productId: input.productId,
        productTitle: input.productTitle,
        productSlug: input.productSlug,
        deploymentLabel: deployment,
        durationMonths: duration,
        quantity: qtyToAdd,
        unitPrice: input.unitPrice,
        currency: input.currency || "INR",
        deliveryEstimate: input.deliveryEstimate || "24-48 Business Hours",
        image: input.image,
        category: input.category,
        pricingModel: input.pricingModel || "quote",
      }
      return [...prev, newItem]
    })
  }, [])

  const removeFromCart = React.useCallback((itemIdOrProductId: string) => {
    setCart((prev) =>
      prev.filter((i) => i.id !== itemIdOrProductId && i.productId !== itemIdOrProductId)
    )
  }, [])

  const updateDuration = React.useCallback((itemIdOrProductId: string, newMonths: number) => {
    setCart((prev) => {
      const targetIdx = prev.findIndex(
        (i) => i.id === itemIdOrProductId || i.productId === itemIdOrProductId
      )
      if (targetIdx === -1) return prev

      const target = prev[targetIdx]
      const newLineId = generateLineId(target.productId, newMonths, target.deploymentLabel)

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

      // Otherwise simply update duration and ID of the target
      const updated = [...prev]
      updated[targetIdx] = {
        ...target,
        id: newLineId,
        durationMonths: newMonths,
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

  const cartSubtotal = React.useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.unitPrice || 0) * item.quantity, 0)
  }, [cart])

  const value = React.useMemo<CommerceContextValue>(
    () => ({
      cart,
      addToCart,
      removeFromCart,
      updateDuration,
      updateQuantity,
      clearCart,
      cartCount,
      cartSubtotal,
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
      updateDuration,
      updateQuantity,
      clearCart,
      cartCount,
      cartSubtotal,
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
