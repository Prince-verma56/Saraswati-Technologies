"use client"

import * as React from "react"
import Link from "next/link"
import { useCommerce } from "@/components/providers/commerce-provider"
import { usePricingMap } from "@/components/providers/pricing-provider"
import { useCartPricing } from "@/hooks/use-cart-pricing"
import { useCurrency } from "@/components/providers/currency-provider"
import { ProductImage } from "@/components/media/product-image"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  ShoppingBag,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  ChevronDown,
} from "lucide-react"
import { cn } from "@/lib/utils"

export function CartDrawer() {
  const {
    cart,
    cartCount,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    closeCartDrawer,
    removeFromCart,
    updateQuantity,
    updateVariant,
    lastAddedLineId,
  } = useCommerce()
  const pricingMap = usePricingMap()
  const { pricedTotal, quoteCount, everyLinePriced } = useCartPricing()
  const { price, basePrice, base, currency } = useCurrency()

  const [isSummaryExpanded, setIsSummaryExpanded] = React.useState(false)

  return (
    <Sheet open={isCartDrawerOpen} onOpenChange={setIsCartDrawerOpen}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md lg:max-w-[460px] p-0 flex flex-col justify-between bg-white border-l border-border shadow-2xl z-50 overflow-hidden"
      >
        {/* ── 1. Drawer Header ────────────────────────────────────────────── */}
        <SheetHeader className="p-4 sm:p-5 border-b border-border/70 bg-surface-soft/40 flex-shrink-0 text-left">
          <div className="flex items-center justify-between pr-8">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="size-2 rounded-full bg-primary" />
                <span className="text-[11px] font-mono font-bold tracking-wider text-primary uppercase">
                  Active System Bag
                </span>
              </div>
              <SheetTitle className="text-lg sm:text-xl font-extrabold text-ink tracking-tight flex items-center gap-2">
                <span>Configured Systems</span>
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold font-mono">
                  {cartCount}
                </span>
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                Review your provisioned SAP environments before checkout.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* ── 2. Scrollable Body: Cart Items or Empty State ───────────────── */}
        <div data-lenis-prevent className="flex-1 overflow-y-scroll p-4 sm:p-5 space-y-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden overscroll-contain">
          {cart.length === 0 ? (
            /* Empty State */
            <div className="py-12 sm:py-16 text-center space-y-4 flex flex-col items-center justify-center">
              <div className="relative">
                <div className="size-16 rounded-3xl bg-surface-soft border border-border/70 flex items-center justify-center text-muted-foreground shadow-xs">
                  <ShoppingBag className="size-7 text-primary" />
                </div>
                <div className="absolute -top-1 -right-1 size-5 rounded-full bg-primary/10 flex items-center justify-center">
                  <Sparkles className="size-3 text-primary" />
                </div>
              </div>

              <div className="space-y-1 max-w-xs">
                <h4 className="text-base font-bold text-ink">Your System Bag is Empty</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  No SAP cloud instances or dedicated on-premises servers have been configured yet.
                </p>
              </div>

              <Button
                size="sm"
                className="rounded-full px-5 text-xs font-bold gap-2 mt-2"
                onClick={closeCartDrawer}
                render={<Link href="/products" />}
              >
                <span>Browse SAP Catalogue</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          ) : (
            /* Items List */
            <div className="space-y-3.5">
              {cart.map((item) => (
                <div
                  key={item.id}
                  data-cart-target-id={item.id}
                  className="p-4 rounded-2xl bg-white border border-border/80 shadow-2xs hover:border-primary/40 transition-colors space-y-3"
                >
                  <div className="flex items-start gap-3.5">
                    {/* Visual Thumbnail */}
                    <div
                      data-cart-thumb-id={item.id}
                      style={{
                        opacity: item.id === lastAddedLineId ? 0 : 1,
                      }}
                      className="size-16 rounded-xl border border-border/60 bg-surface-soft/60 flex items-center justify-center p-1.5 shrink-0 overflow-hidden transition-opacity duration-200"
                    >
                      <ProductImage
                        slug={item.productSlug}
                        src={item.image}
                        title={item.productTitle}
                        category={item.category}
                        containerClassName="w-full h-full"
                        sizes="64px"
                      />
                    </div>

                    {/* Metadata & Title */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.2 rounded bg-primary/10 text-primary text-[10px] font-extrabold">
                          SAP
                        </span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium">
                          {item.deploymentLabel}
                        </Badge>
                      </div>

                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={closeCartDrawer}
                        className="block text-xs sm:text-sm font-bold text-ink hover:text-deep-blue transition-colors line-clamp-1"
                      >
                        {item.productTitle}
                      </Link>

                      <p className="text-[11px] text-muted-foreground">
                        Handover: <strong className="text-ink font-semibold">{item.deliveryEstimate || "24–48h"}</strong>
                      </p>
                    </div>

                    {/* Remove Action */}
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="size-7 rounded-lg border border-border/70 text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      aria-label={`Remove ${item.productTitle} from bag`}
                      title="Remove item"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>

                  {/* Configuration Controls: Duration + Quantity */}
                  <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-3 text-xs">
                    {/* Published configuration — only where the business lists options. */}
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground font-medium">Config:</span>
                      {(pricingMap[item.productSlug]?.variants.length ?? 0) > 1 ? (
                        <select
                          value={item.variantLabel ?? pricingMap[item.productSlug]!.variants[0].label}
                          onChange={(event) => updateVariant(item.id, event.target.value)}
                          className="h-7 max-w-[11rem] truncate rounded-lg border border-border bg-surface px-2 text-[11px] font-semibold text-ink outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                          aria-label="Select the published configuration"
                        >
                          {pricingMap[item.productSlug]!.variants.map((variant) => (
                            <option key={variant.label} value={variant.label}>
                              {variant.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="truncate text-[11px] font-semibold text-ink">{item.variantLabel || "Standard"}</span>
                      )}
                    </div>

                    {/* Quantity Stepper */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground font-medium">Qty:</span>
                      <div className="flex items-center rounded-lg border border-border bg-surface">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
                          className="size-6 flex items-center justify-center font-bold text-xs text-ink hover:bg-surface-soft rounded-l-lg transition-colors cursor-pointer"
                          aria-label="Decrease instance count"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-ink">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, Math.min(10, item.quantity + 1))}
                          className="size-6 flex items-center justify-center font-bold text-xs text-ink hover:bg-surface-soft rounded-r-lg transition-colors cursor-pointer"
                          aria-label="Increase instance count"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── 3. Sticky Drawer Footer: Summary & Actions ──────────────────── */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-border bg-surface-soft/60 space-y-3 flex-shrink-0">
            {/* Collapsible Order / Configuration Summary */}
            <div className="rounded-xl border border-border/80 bg-white/80 p-2.5 shadow-2xs backdrop-blur-xs">
              <button
                type="button"
                onClick={() => setIsSummaryExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs text-muted-foreground hover:text-ink transition-colors cursor-pointer select-none"
                aria-expanded={isSummaryExpanded}
                aria-label="Toggle environment summary details"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-ink">Order Summary</span>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-mono font-bold bg-primary/10 text-primary border-primary/20">
                    {cartCount} System{cartCount > 1 ? "s" : ""}
                  </Badge>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-primary font-semibold">
                  <span>{isSummaryExpanded ? "Hide Details" : "View Details"}</span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-300 ease-out text-primary",
                      isSummaryExpanded && "rotate-180"
                    )}
                  />
                </div>
              </button>

              {/* Collapsible Details via Pure CSS Grid Height Animation */}
              <div
                className={cn(
                  "grid transition-all duration-300 ease-in-out",
                  isSummaryExpanded
                    ? "grid-rows-[1fr] opacity-100 pt-2.5 mt-2 border-t border-border/60"
                    : "grid-rows-[0fr] opacity-0"
                )}
              >
                <div className="overflow-hidden space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Configured Environments</span>
                    <span className="font-bold text-ink">{cartCount} System(s)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Listed subtotal</span>
                    <span className="font-bold tabular-nums text-ink">{pricedTotal > 0 ? price(pricedTotal)?.text : "—"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Commercial model</span>
                    <span className="font-bold text-primary">{everyLinePriced ? "Listed prices" : `Quote on spec${quoteCount > 0 ? ` (${quoteCount})` : ""}`}</span>
                  </div>
                  {pricedTotal > 0 && currency.code !== base.code && (
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Invoiced in {base.name.toLowerCase()}s</span>
                      <span className="font-semibold tabular-nums">{basePrice(pricedTotal)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Final invoice confirmed by the team</span>
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <ShieldCheck className="size-3" />
                      SLA Guaranteed
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <Button
                size="lg"
                className="w-full h-10 text-xs font-bold gap-2 shadow-xs"
                onClick={closeCartDrawer}
                render={<Link href="/checkout" />}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="size-3.5" />
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs font-semibold border-border/80 hover:bg-white"
                  onClick={closeCartDrawer}
                  render={<Link href="/cart" />}
                >
                  <span>View Full Bag</span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs font-semibold text-muted-foreground hover:text-ink"
                  onClick={closeCartDrawer}
                >
                  <span>Continue Shopping</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
