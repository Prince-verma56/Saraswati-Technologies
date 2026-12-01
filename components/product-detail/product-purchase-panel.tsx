"use client"

import * as React from "react"
import Link from "next/link"
import { useCommerce, generateLineId } from "@/components/providers/commerce-provider"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { getProductImage } from "@/data/catalogue/product-images"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { showCartToast } from "@/components/cart/cart-toast"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Heart,
  ShoppingCart,
  Check,
  ShieldCheck,
  Clock,
  Send,
  Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface ProductPurchasePanelProps {
  product: CatalogueProduct
}

const DURATION_OPTIONS = [
  { months: 1, label: "1 Month", popular: false },
  { months: 3, label: "3 Months", popular: true },
  { months: 6, label: "6 Months", popular: false },
  { months: 12, label: "12 Months", popular: false },
]

export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  const { addToCart, isFavorite, toggleFavorite, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()
  const [selectedDuration, setSelectedDuration] = React.useState(3)
  const [quantity, setQuantity] = React.useState(1)
  const [isAdded, setIsAdded] = React.useState(false)

  const favorite = isFavorite(product.slug)

  const handleAddToCart = () => {
    const resolvedImage =
      getProductImage(product.slug) || product.image || product.visualUrl

    const targetLineId = generateLineId(
      product.id,
      selectedDuration,
      product.deployment
    )

    addToCart({
      id: targetLineId,
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      deploymentLabel: product.deployment,
      durationMonths: selectedDuration,
      quantity,
      currency: "INR",
      deliveryEstimate: "24-48 Business Hours",
      image: resolvedImage || undefined,
      category: product.category,
      pricingModel: "quote",
    })

    // Immediately open the right-side cart drawer as the animation destination
    openCartDrawer()

    setIsAdded(true)
    setTimeout(() => setIsAdded(false), 2200)

    // Trigger smooth flight animation directly into the cart drawer thumbnail
    if (!prefersReducedMotion && typeof document !== "undefined") {
      const sourceEl = document.getElementById("product-hero-image")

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
              durationMonths: selectedDuration,
              quantity,
            })
          },
        })
      } else {
        showCartToast({
          title: product.title,
          durationMonths: selectedDuration,
          quantity,
        })
      }
    } else {
      showCartToast({
        title: product.title,
        durationMonths: selectedDuration,
        quantity,
      })
    }
  }

  return (
    <div className="rounded-3xl border border-border/80 bg-white p-6 sm:p-7 shadow-xs space-y-6">
      {/* Configuration Status Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border/60">
        <div>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Server Provisioning
          </span>
          <p className="text-sm font-bold text-ink">Custom Enterprise Spec</p>
        </div>
        <Badge
          variant="outline"
          className="border-emerald-500/30 bg-emerald-50 text-emerald-700 text-xs font-medium gap-1"
        >
          <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
          Active Provisioning
        </Badge>
      </div>

      {/* Duration Selector */}
      <div className="space-y-2.5">
        <label className="text-xs font-bold text-ink uppercase tracking-wider flex items-center justify-between">
          <span>Provisioning Duration</span>
          <span className="text-[11px] font-normal text-muted-foreground">
            Renewable on expiry
          </span>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {DURATION_OPTIONS.map((opt) => {
            const isSelected = selectedDuration === opt.months
            return (
              <button
                key={opt.months}
                type="button"
                onClick={() => setSelectedDuration(opt.months)}
                className={cn(
                  "relative flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all",
                  isSelected
                    ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                    : "border-border/80 bg-surface hover:bg-surface-soft text-ink"
                )}
              >
                {opt.popular && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-primary text-white text-[9px] font-bold tracking-tight">
                    Standard
                  </span>
                )}
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Quantity Selector */}
      <div className="flex items-center justify-between py-2 border-y border-border/60">
        <span className="text-xs font-bold text-ink uppercase tracking-wider">
          Instance Count
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="size-7 rounded-lg border border-border flex items-center justify-center text-xs font-bold text-ink hover:bg-surface"
            aria-label="Decrease quantity"
          >
            -
          </button>
          <span className="w-8 text-center text-xs font-bold text-ink">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(10, q + 1))}
            className="size-7 rounded-lg border border-border flex items-center justify-center text-xs font-bold text-ink hover:bg-surface"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
      </div>

      {/* Pricing Policy Box */}
      <div className="p-4 rounded-2xl bg-surface-soft/60 border border-border/70 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground font-medium">Pricing Model:</span>
          <span className="font-bold text-ink">Quote Upon Configuration</span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Standard infrastructure fees cover dedicated remote server access, 24x7 Basis support,
          daily snapshots, and OS maintenance.{" "}
          <strong className="text-ink font-semibold">18% GST</strong> applicable on official invoices.
        </p>
      </div>

      {/* CTA Buttons */}
      <div className="space-y-2.5 pt-1">
        <Button
          size="lg"
          onClick={handleAddToCart}
          className={cn(
            "w-full h-12 text-sm font-bold gap-2 transition-all",
            isAdded
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-primary hover:bg-primary/95 text-white"
          )}
        >
          {isAdded ? (
            <>
              <Check className="size-4 stroke-[3]" />
              Added to System Bag!
            </>
          ) : (
            <>
              <ShoppingCart className="size-4" />
              Add to Bag ({selectedDuration} Mo.)
            </>
          )}
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="lg"
            className="h-10 text-xs font-semibold border-border/80 hover:border-primary/40 hover:text-deep-blue gap-1.5"
            render={<Link href={`/contact?product=${encodeURIComponent(product.slug)}`} />}
          >
            <Send className="size-3.5" />
            Request Quote
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={() => toggleFavorite(product.slug)}
            className={cn(
              "h-10 text-xs font-semibold border-border/80 gap-1.5 transition-colors",
              favorite
                ? "border-rose-300 bg-rose-50/50 text-rose-600 hover:bg-rose-50"
                : "hover:border-primary/40 text-ink"
            )}
          >
            <Heart
              className={cn("size-3.5", favorite && "fill-rose-500 text-rose-500")}
            />
            {favorite ? "Favorited" : "Save"}
          </Button>
        </div>
      </div>

      {/* Trust Badges */}
      <div className="pt-2 border-t border-border/60 grid grid-cols-2 gap-3 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Clock className="size-3.5 text-primary shrink-0" />
          <span>24–48h SLA Handover</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-primary shrink-0" />
          <span>Encrypted Remote GUI</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap className="size-3.5 text-primary shrink-0" />
          <span>24x7 Basis Monitoring</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-primary shrink-0" />
          <span>Daily Backups Included</span>
        </div>
      </div>
    </div>
  )
}
