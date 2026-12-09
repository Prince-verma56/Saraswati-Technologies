"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import Link from "next/link"
import { useCommerce } from "@/components/providers/commerce-provider"
import { SubscriptionConfigurator } from "@/components/commerce/subscription-configurator"
import { MatrixConfigurator } from "@/components/commerce/matrix-configurator"
import { findCell } from "@/lib/pricing/configuration"
import { usePricingMap } from "@/components/providers/pricing-provider"
import { useCartPricing } from "@/hooks/use-cart-pricing"
import { useCurrency } from "@/components/providers/currency-provider"
import { ProductImage } from "@/components/media/product-image"
import { CartEmpty } from "./cart-empty"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LineLink } from "@/components/ui/skiper-ui/skiper40"
import {
  Trash2,
  ArrowRight,
  ShieldCheck,
  Clock,
  RotateCcw,
} from "lucide-react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

export function CartView() {
  const prefersReducedMotion = useReducedMotion()
  const { cart, removeFromCart, updateVariant, updateQuantity, updateSubscription, updateConfiguration, clearCart, cartCount } =
    useCommerce()
  const pricingMap = usePricingMap()
  const { lines, pricedTotal, quoteCount, everyLinePriced } = useCartPricing()
  const { price, basePrice, base, currency } = useCurrency()
  /** Hosting assurances belong to hosted systems; a bag of subscriptions has none. */
  const hasHostedSystem = lines.some((line) => !line.subscription)

  if (cart.length === 0) {
    return <CartEmpty />
  }

  return (
    <div className="space-y-8 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div>
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              System Configuration Bag
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            Review Your Configured SAP Systems ({cartCount})
          </h1>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={clearCart}
          className="text-xs text-muted-foreground hover:text-destructive gap-1.5"
        >
          <RotateCcw className="size-3.5" />
          <span>Clear Bag</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Cart Items List */}
        <div className="lg:col-span-8 space-y-4">
          <AnimatePresence initial={false}>
            {lines.map((item) => (
            <motion.div
              key={item.id}
              layout={!prefersReducedMotion}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: "easeOut" }}
              className="p-5 sm:p-6 rounded-3xl bg-white border border-border/80 shadow-2xs hover:border-primary/40 transition-colors"
            >
              <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                {/* 3D Product Visual Thumbnail */}
                <div className="size-20 sm:size-24 rounded-2xl border border-border/70 bg-surface-soft/60 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
                  <ProductImage
                    slug={item.productSlug}
                    src={item.image}
                    title={item.productTitle}
                    category={item.category}
                    containerClassName="w-full h-full"
                    sizes="(max-width: 640px) 80px, 96px"
                  />
                </div>

                {/* Item Body: Metadata, Title, Delivery SLA */}
                <div className="flex-1 min-w-0 space-y-1.5 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-extrabold">
                        SAP
                      </span>
                      <Badge variant="outline" className="text-[10px] font-medium">
                        {item.deploymentLabel}
                      </Badge>
                      {item.category && (
                        <span className="text-[11px] text-muted-foreground font-medium hidden sm:inline">
                          • {item.category}
                        </span>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeFromCart(item.id)}
                      className="size-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                      aria-label={`Remove ${item.productTitle} from bag`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>

                  <Link href={`/products/${item.productSlug}`}>
                    <h3 className="text-base sm:text-lg font-bold text-ink hover:text-deep-blue transition-colors">
                      {item.productTitle}
                    </h3>
                  </Link>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {item.config ? (
                      <>
                        <span>
                          Access duration: <strong className="text-ink">{item.config.monthsLabel}</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Users: <strong className="text-ink">{item.config.usersLabel}</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Instances: <strong className="text-ink">{item.quantity}</strong>
                        </span>
                      </>
                    ) : item.subscription ? (
                      <>
                        <span>
                          Subscription:{" "}
                          <strong className="text-ink">
                            {item.subscription.months} month{item.subscription.months === 1 ? "" : "s"} ·{" "}
                            {item.subscription.users} authorized user{item.subscription.users === 1 ? "" : "s"}
                          </strong>
                        </span>
                        <span>•</span>
                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-emerald-600 inline-block" />
                          Learning &amp; certification access
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          Estimated Handover:{" "}
                          <strong className="text-ink">
                            {item.deliveryEstimate || "24–48 Business Hours"}
                          </strong>
                        </span>
                        <span>•</span>
                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                          <span className="size-1.5 rounded-full bg-emerald-600 inline-block" />
                          Pre-configured Kernel
                        </span>
                      </>
                    )}
                  </div>

                  {/* Controls. A subscription is configured by term and user
                      count, so it gets the configurator instead of the
                      configuration chips and the instance stepper — an
                      "instance" of a learning entitlement means nothing. */}
                  {item.isMatrix && item.config && pricingMap[item.productSlug] ? (
                    /* A grid line is re-configured in place: duration, users and
                       instances are three independent controls, exactly as on
                       the product page, and each change re-reads the published
                       cell rather than scaling the old price. */
                    <div className="mt-3 border-t border-border/60 pt-3">
                      <MatrixConfigurator
                        variant="inline"
                        productTitle={item.productTitle}
                        productSlug={item.productSlug}
                        config={pricingMap[item.productSlug]!.configuration}
                        value={{ months: item.config.months, users: item.config.users, instances: item.quantity }}
                        onChange={(next) => {
                          const configuration = pricingMap[item.productSlug]!.configuration
                          const cell = findCell(configuration, next.months, next.users)
                          if (!cell) return
                          const monthsLabel = configuration.durations.find((d) => d.months === next.months)?.label ?? ""
                          const usersLabel = configuration.userTiers.find((t) => t.users === next.users)?.label ?? ""
                          if (next.months !== item.config!.months || next.users !== item.config!.users) {
                            updateConfiguration(
                              item.id,
                              { months: next.months, monthsLabel, users: next.users, usersLabel },
                              `${monthsLabel} · ${usersLabel}`
                            )
                          }
                          if (next.instances !== item.quantity) updateQuantity(item.id, next.instances)
                        }}
                        taxRatePercent={pricingMap[item.productSlug]?.taxRatePercent ?? null}
                        taxInclusive={pricingMap[item.productSlug]?.taxInclusive ?? true}
                      />
                    </div>
                  ) : item.subscription && pricingMap[item.productSlug]?.subscription.enabled ? (
                    <div className="mt-3 border-t border-border/60 pt-3">
                      <SubscriptionConfigurator
                        variant="inline"
                        productSlug={item.productSlug}
                        config={pricingMap[item.productSlug]!.subscription}
                        value={{
                          months: item.subscription.months,
                          users: item.subscription.users,
                          couponCode: item.subscription.couponCode ?? null,
                        }}
                        onChange={(next) =>
                          updateSubscription(item.id, {
                            months: next.months,
                            users: next.users,
                            couponCode: next.couponCode ?? undefined,
                          })
                        }
                        taxRatePercent={pricingMap[item.productSlug]?.taxRatePercent ?? null}
                        taxInclusive={pricingMap[item.productSlug]?.taxInclusive ?? true}
                      />
                    </div>
                  ) : (
                    <div className="pt-3 mt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-4 text-xs">
                      {/* Configuration: only the options the business publishes. */}
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground font-medium">Configuration:</span>
                        {(pricingMap[item.productSlug]?.variants.length ?? 0) > 1 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {pricingMap[item.productSlug]!.variants.map((variant) => {
                              const isSelected = (item.variantLabel ?? "") === variant.label
                              return (
                                <button
                                  key={variant.label}
                                  type="button"
                                  onClick={() => updateVariant(item.id, variant.label)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all ${
                                    isSelected
                                      ? "bg-primary text-white border-primary shadow-xs"
                                      : "bg-surface hover:bg-surface-soft border-border/80 text-ink"
                                  }`}
                                >
                                  {variant.label}
                                </button>
                              )
                            })}
                          </div>
                        ) : (
                          <span className="font-semibold text-ink">{item.variantLabel || "Standard"}</span>
                        )}
                      </div>

                      {/* Instance Count Stepper */}
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground font-medium">Instances:</span>
                        <div className="flex items-center gap-1 bg-surface-soft/80 p-0.5 rounded-lg border border-border/70">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, Math.max(1, item.quantity - 1))
                            }
                            className="size-6 rounded-md bg-white border border-border flex items-center justify-center font-bold hover:bg-surface text-ink transition-colors"
                            aria-label="Decrease quantity"
                          >
                            -
                          </button>
                          <span className="w-7 text-center font-bold text-xs text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, Math.min(10, item.quantity + 1))
                            }
                            className="size-6 rounded-md bg-white border border-border flex items-center justify-center font-bold hover:bg-surface text-ink transition-colors"
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Line total, resolved from the published catalogue. */}
                      <div className="ml-auto text-right">
                        <span className="block text-[11px] text-muted-foreground">Line total</span>
                        <span className="text-sm font-bold tabular-nums text-ink">
                          {item.lineTotal === null ? "On quote" : price(item.lineTotal)?.text}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
            ))}
          </AnimatePresence>

          {/* Continue Shopping Link */}
          <div className="pt-2">
            <LineLink href="/products" className="text-xs font-bold text-primary">
              ← Add Another System from Catalogue
            </LineLink>
          </div>
        </div>

        {/* Right Column: Order Summary & Checkout Trigger */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="p-6 rounded-3xl bg-white border border-border/80 shadow-xs space-y-5">
            <h3 className="text-base font-bold text-ink border-b border-border/60 pb-3">
              Quotation & Summary
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Configured Systems</span>
                <span className="font-bold text-ink">{cartCount} Environment(s)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Listed subtotal</span>
                <span className="font-bold tabular-nums text-ink">{pricedTotal > 0 ? price(pricedTotal)?.text : "—"}</span>
              </div>
              {quoteCount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">On quote</span>
                  <span className="font-bold text-ink">{quoteCount} system{quoteCount === 1 ? "" : "s"}</span>
                </div>
              )}
              {hasHostedSystem && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">24x7 Basis Support</span>
                    <span className="font-semibold text-emerald-600">Included</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Automated Daily Backups</span>
                    <span className="font-semibold text-emerald-600">Included</span>
                  </div>
                </>
              )}
              {pricedTotal > 0 && currency.code !== base.code && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Invoiced in {base.name.toLowerCase()}s</span>
                  <span className="font-semibold tabular-nums text-ink">{basePrice(pricedTotal)}</span>
                </div>
              )}
              <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                <span className="font-bold text-ink">Commercial model</span>
                <span className="font-bold text-primary">{everyLinePriced ? "Listed prices" : "Quote on spec"}</span>
              </div>
            </div>

            {/* Tax and Compliance Notice */}
            <div className="p-3.5 rounded-2xl bg-surface-soft border border-border/70 text-[11px] text-muted-foreground space-y-1">
              <p className="leading-snug">
                <strong className="text-ink">Listed prices</strong> are the amounts Saraswati Technologies publishes for each system. The team confirms the final invoice, including any applicable tax, before anything is charged.
              </p>
              {hasHostedSystem && (
                <p className="leading-snug">
                  All hosted systems operate under SAP Non-Commercial Licensing (NCL) terms.
                </p>
              )}
            </div>

            <Button
              size="lg"
              className="w-full text-xs sm:text-sm font-bold gap-2 h-12"
              render={<Link href="/checkout" />}
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>

          {/* SLA Badges */}
          <div className="p-4 rounded-2xl bg-white border border-border/70 text-xs space-y-2 text-muted-foreground">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              <span>SSL Gateway Tunnel Encrypted</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-primary shrink-0" />
              <span>24–48h SLA Provisioning Guarantee</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
