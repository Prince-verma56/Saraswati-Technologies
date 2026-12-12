"use client"

import * as React from "react"
import Link from "next/link"
import { Award, BookOpen, Check, Clock, Heart, MonitorPlay, Send, ShieldCheck, ShoppingCart, Users, Zap } from "lucide-react"
import { generateLineId, useCommerce } from "@/components/providers/commerce-provider"
import { useProductPricing } from "@/components/providers/pricing-provider"
import { showCartToast } from "@/components/cart/cart-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CatalogueProduct } from "@/data/catalogue/products-data"
import { getProductImage } from "@/data/catalogue/product-images"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { flyToCartDrawer } from "@/lib/fly-to-cart"
import { useCurrency } from "@/components/providers/currency-provider"
import { productPriceDisplay, resolveUnitPrice } from "@/lib/pricing/format"
import { EMPTY_SUBSCRIPTION, publishedTerms } from "@/lib/pricing/subscription"
import { defaultSelection, findCell, lowestCellAmount, sellsByMatrix } from "@/lib/pricing/configuration"
import { MatrixConfigurator, type MatrixSelection } from "@/components/commerce/matrix-configurator"
import { SubscriptionConfigurator, type SubscriptionSelection } from "@/components/commerce/subscription-configurator"
import { SalesQuoteLink } from "@/components/commerce/sales-quote-link"
import type { SubscriptionQuote } from "@/lib/pricing/subscription"
import { cn } from "@/lib/utils"
import { productActionId, track } from "@/lib/analytics/attributes"

interface ProductPurchasePanelProps {
  product: CatalogueProduct
}

/**
 * Commercial panel for one product.
 *
 * Everything it shows comes from the published pricing record: the amount, the
 * access terms and the tax line. Terms are the ones the business publishes on
 * its own store — typically 1, 2 and 3 months, plus a dedicated-server option
 * on some products — and a product with no published figure asks for a quote
 * rather than showing an invented number.
 */
export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  const { addToCart, isFavorite, toggleFavorite, openCartDrawer, setLastAddedLineId } = useCommerce()
  const prefersReducedMotion = useReducedMotion()
  const pricing = useProductPricing(product.slug)
  const variants = pricing?.variants ?? []

  const subscription = pricing?.subscription ?? EMPTY_SUBSCRIPTION
  const subscriptionTerms = publishedTerms(subscription)
  const sellsSubscription = subscription.enabled && subscriptionTerms.length > 0

  // Duration × users, with every combination explicitly priced.
  const configuration = pricing?.configuration
  const sellsMatrix = !sellsSubscription && sellsByMatrix(configuration)
  const matrixDefault = configuration ? defaultSelection(configuration) : null
  const [matrix, setMatrix] = React.useState<MatrixSelection>({
    months: matrixDefault?.months ?? 1,
    users: matrixDefault?.users ?? 1,
    instances: 1,
  })
  const matrixCell = sellsMatrix && configuration ? findCell(configuration, matrix.months, matrix.users) : null

  const [selectedVariant, setSelectedVariant] = React.useState<string>(variants[0]?.label ?? "")
  const [quantity, setQuantity] = React.useState(1)
  const [isAdded, setIsAdded] = React.useState(false)
  const [plan, setPlan] = React.useState<SubscriptionSelection>({
    months: subscriptionTerms[0]?.months ?? 1,
    users: subscription.defaultUsers,
    couponCode: null,
  })
  /** The server's own answer; only a discount it confirmed reaches the bag. */
  const [confirmedQuote, setConfirmedQuote] = React.useState<SubscriptionQuote | null>(null)

  const favorite = isFavorite(product.slug)
  const display = productPriceDisplay(pricing)
  // One interface for every amount on this panel, so the listed price, the term
  // options and the total can never disagree about currency.
  const { price, basePrice, base, currency } = useCurrency()
  const unitPrice = resolveUnitPrice(pricing, variants.length > 0 ? selectedVariant : undefined)
  const total = unitPrice === null ? null : unitPrice * quantity

  const handleAddToCart = () => {
    const resolvedImage = getProductImage(product.slug) || product.image || product.visualUrl
    const matrixLabel =
      sellsMatrix && configuration && matrixCell
        ? `${configuration.durations.find((d) => d.months === matrixCell.months)?.label ?? `${matrixCell.months} Months`} · ${
            configuration.userTiers.find((t) => t.users === matrixCell.users)?.label ?? `${matrixCell.users} Users`
          }`
        : undefined
    const variantLabel = sellsSubscription
      ? undefined
      : sellsMatrix
        ? matrixLabel
        : variants.length > 0
          ? selectedVariant
          : undefined
    const targetLineId = generateLineId(product.id, product.deployment)

    addToCart({
      id: targetLineId,
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      deploymentLabel: product.deployment,
      // The panel submits the configuration the customer is looking at, so it
      // replaces whatever the line held rather than stacking onto it.
      replaceConfiguration: true,
      variantLabel,
      quantity: sellsSubscription ? 1 : sellsMatrix ? matrix.instances : quantity,
      ...(sellsMatrix && matrixCell && configuration
        ? {
            config: {
              months: matrixCell.months,
              monthsLabel: configuration.durations.find((d) => d.months === matrixCell.months)?.label ?? "",
              users: matrixCell.users,
              usersLabel: configuration.userTiers.find((t) => t.users === matrixCell.users)?.label ?? "",
            },
          }
        : {}),
      ...(sellsSubscription
        ? {
            subscription: {
              months: plan.months,
              users: plan.users,
              ...(confirmedQuote?.couponCode ? { couponCode: confirmedQuote.couponCode } : {}),
            },
          }
        : {}),
      currency: "INR",
      deliveryEstimate: "24-48 Business Hours",
      image: resolvedImage || undefined,
      category: product.category,
    })

    openCartDrawer()
    setIsAdded(true)
    setTimeout(() => setIsAdded(false), 2200)

    const toast = () =>
      showCartToast({
        title: product.title,
        configuration: sellsSubscription ? `${plan.months} month${plan.months === 1 ? "" : "s"} · ${plan.users} user${plan.users === 1 ? "" : "s"}` : variantLabel,
        quantity: sellsSubscription ? 1 : sellsMatrix ? matrix.instances : quantity,
      })
    const sourceEl = prefersReducedMotion || typeof document === "undefined" ? null : document.getElementById("product-hero-image")

    if (!sourceEl) {
      setLastAddedLineId(null)
      toast()
      return
    }

    flyToCartDrawer({
      sourceElement: sourceEl,
      targetLineId,
      imageSrc: resolvedImage || undefined,
      onBeforeFlight: () => setLastAddedLineId(targetLineId),
      onLand: () => {
        setLastAddedLineId(null)
        toast()
      },
    })
  }

  return (
    <div className="space-y-6 rounded-3xl border border-border/80 bg-white p-6 shadow-xs sm:p-7">
      {/* Price */}
      <div className="border-b border-border/60 pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {sellsSubscription || sellsMatrix ? "From" : display.hasAmount ? display.label ?? "Listed price" : "Commercial terms"}
            </span>
            {sellsMatrix && lowestCellAmount(configuration) !== null ? (
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-[2rem] font-bold leading-none tracking-[-0.035em] text-ink">
                  {price(lowestCellAmount(configuration)!)?.text}
                </span>
                <span className="text-[13px] font-medium text-muted-foreground">lowest listed configuration</span>
              </p>
            ) : sellsSubscription && subscription.unitAmount !== null ? (
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-[2rem] font-bold leading-none tracking-[-0.035em] text-ink">{price(subscription.unitAmount)?.text}</span>
                <span className="text-[13px] font-medium text-muted-foreground">per user / month</span>
              </p>
            ) : display.hasAmount ? (
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                {display.prefix && <span className="text-[13px] font-semibold text-muted-foreground">{display.prefix}</span>}
                <span className="text-[2rem] font-bold leading-none tracking-[-0.035em] text-ink">{price(display.amountInBase)?.text}</span>
                {display.period && <span className="text-[13px] font-medium text-muted-foreground">{display.period}</span>}
              </p>
            ) : (
              <p className="mt-1 text-[1.375rem] font-bold leading-tight tracking-[-0.025em] text-ink">{display.callToAction}</p>
            )}
            {!sellsSubscription && !sellsMatrix && display.taxAmountInBase !== null && (
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                {display.taxOverride ??
                  `${display.taxInclusive ? "Price incl." : "Plus"} GST (${display.taxRatePercent}%) ${price(display.taxAmountInBase)?.text}`}
              </p>
            )}
          </div>
          <Badge variant="outline" className="shrink-0 gap-1 border-emerald-500/30 bg-emerald-50 text-xs font-medium text-emerald-700">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-600" />
            Available
          </Badge>
        </div>
        {!sellsSubscription && !sellsMatrix && !display.hasAmount && (
          <p className="mt-2.5 text-[12px] leading-relaxed text-muted-foreground">
            No price is published for this system. Tell us the landscape you need and we will confirm the commercials.
          </p>
        )}
      </div>

      {sellsMatrix && configuration ? (
        <MatrixConfigurator
          productTitle={product.title}
          productSlug={product.slug}
          config={configuration}
          value={matrix}
          onChange={setMatrix}
          taxRatePercent={pricing?.taxRatePercent ?? null}
          taxInclusive={pricing?.taxInclusive ?? true}
        />
      ) : sellsSubscription ? (
        <SubscriptionConfigurator
          productSlug={product.slug}
          config={subscription}
          value={plan}
          onChange={setPlan}
          taxRatePercent={pricing?.taxRatePercent ?? null}
          taxInclusive={pricing?.taxInclusive ?? true}
          onQuote={(quote, confirmed) => setConfirmedQuote(confirmed ? quote : null)}
        />
      ) : (
        <>
        {/* Verified configuration options — shown only where the business publishes them. */}
        {variants.length > 0 ? (
          <fieldset className="space-y-2.5">
            <legend className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-ink">
              <span>Access term</span>
              <span className="text-[11px] font-normal normal-case tracking-normal text-muted-foreground">As listed by Saraswati</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {variants.map((variant) => {
                const isSelected = selectedVariant === variant.label
                return (
                  <button
                    key={variant.label}
                    type="button"
                    aria-pressed={isSelected}
                    {...track(productActionId(product.slug, "choose-configuration"), `Configuration: ${variant.label}`, {
                      event: "product_config_change",
                      product: product.slug,
                    })}
                    onClick={() => setSelectedVariant(variant.label)}
                    className={cn(
                      "flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border/80 bg-surface hover:bg-surface-soft"
                    )}
                  >
                    <span className={cn("text-[12px] font-semibold", isSelected ? "text-primary" : "text-ink")}>{variant.label}</span>
                    <span className="text-[12.5px] font-bold tabular-nums text-ink">{price(variant.amount)?.text}</span>
                    {variant.note && <span className="text-[10.5px] text-muted-foreground">{variant.note}</span>}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-soft/60 px-3.5 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-ink">Configuration</span>
            <span className="text-[12.5px] font-semibold text-ink">{product.deployment} · standard</span>
          </div>
        )}

        {/* Instance count */}
        <div className="flex items-center justify-between border-y border-border/60 py-2">
          <span className="text-xs font-bold uppercase tracking-wider text-ink">Instance count</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex size-7 items-center justify-center rounded-lg border border-border text-xs font-bold text-ink hover:bg-surface"
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className="w-8 text-center text-xs font-bold text-ink">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(10, q + 1))}
              className="flex size-7 items-center justify-center rounded-lg border border-border text-xs font-bold text-ink hover:bg-surface"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        </div>

        {/* Total, and what the charge covers (the company's own published wording). */}
        <div className="space-y-2 rounded-2xl border border-border/70 bg-surface-soft/60 p-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium text-muted-foreground">{total === null ? "Total" : `Total for ${quantity} instance${quantity === 1 ? "" : "s"}`}</span>
            <span className="font-bold tabular-nums text-ink">{total === null ? "On quote" : price(total)?.text}</span>
          </div>
          {/* The invoiced figure stays visible whenever a conversion is shown, so
              the authoritative amount is never only an approximation. */}
          {total !== null && currency.code !== base.code && (
            <p className="text-[11px] font-medium text-muted-foreground">Invoiced as {basePrice(total)}</p>
          )}
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Saraswati Technologies charges for the support services, not for the SAP system access itself. The bag is a scoping list — the team confirms every figure before anything is invoiced.
          </p>
        </div>
        </>
      )}

      {/* The same standing offer on products that are not configured by grid:
          the discount for a longer term or a larger team applies to the whole
          catalogue, not only to the products with a duration × users menu. */}
      {!sellsMatrix && (
        <SalesQuoteLink
          productTitle={product.title}
          selection={
            sellsSubscription
              ? [`Subscription: ${plan.months} month(s)`, `Users: ${plan.users}`]
              : [`Configuration: ${selectedVariant || "Standard"}`, `Instances: ${quantity}`]
          }
        />
      )}

      {/* Actions */}
      <div className="space-y-2.5 pt-1">
        <Button
          size="lg"
          disabled={sellsMatrix && matrixCell === null}
          {...track(productActionId(product.slug, "add-to-bag"), `Add ${product.title} to bag`, {
            event: "cart_add",
            product: product.slug,
          })}
          onClick={handleAddToCart}
          className={cn(
            "h-12 w-full gap-2 text-sm font-bold transition-all",
            isAdded ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-primary text-white hover:bg-primary/95"
          )}
        >
          {isAdded ? (
            <>
              <Check className="size-4 stroke-[3]" />
              Added to system bag
            </>
          ) : (
            <>
              <ShoppingCart className="size-4" />
              {sellsSubscription
                ? "Add subscription to bag"
                : sellsMatrix && matrixCell === null
                  ? "Quoted by our sales team"
                  : "Add to bag"}
            </>
          )}
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="lg"
            className="h-10 gap-1.5 border-border/80 text-xs font-semibold hover:border-primary/40 hover:text-deep-blue"
            {...track(productActionId(product.slug, "request-quote"), `Request a quote for ${product.title}`, {
              product: product.slug,
            })}
            render={<Link href={`/contact?product=${encodeURIComponent(product.slug)}`} />}
          >
            <Send className="size-3.5" />
            Request quote
          </Button>

          <Button
            variant="outline"
            size="lg"
            {...track(productActionId(product.slug, "save"), `Save ${product.title}`, { product: product.slug })}
            onClick={() => toggleFavorite(product.slug)}
            className={cn(
              "h-10 gap-1.5 border-border/80 text-xs font-semibold transition-colors",
              favorite ? "border-rose-300 bg-rose-50/50 text-rose-600 hover:bg-rose-50" : "text-ink hover:border-primary/40"
            )}
          >
            <Heart className={cn("size-3.5", favorite && "fill-rose-500 text-rose-500")} />
            {favorite ? "Favorited" : "Save"}
          </Button>
        </div>
      </div>

      {/* Trust badges. A learning subscription gets what it actually includes —
          the hosting badges below describe a provisioned server it has none of. */}
      <div className="grid grid-cols-2 gap-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        {(sellsSubscription
          ? [
              { icon: MonitorPlay, label: "Expert-led live sessions" },
              { icon: BookOpen, label: "Hands-on practice systems" },
              { icon: Award, label: "4 exam attempts a year" },
              { icon: Users, label: "Per authorized user" },
            ]
          : [
              { icon: Clock, label: "24–48h SLA handover" },
              { icon: ShieldCheck, label: "Encrypted remote GUI" },
              { icon: Zap, label: "24x7 Basis monitoring" },
              { icon: ShieldCheck, label: "Daily backups included" },
            ]
        ).map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <Icon className="size-3.5 shrink-0 text-primary" />
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
