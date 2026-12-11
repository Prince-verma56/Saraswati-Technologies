import "server-only"
import { inArray } from "drizzle-orm"
import { findCell, sellsByMatrix } from "@/lib/pricing/configuration"
import { resolveUnitPrice, taxAmountFor } from "@/lib/pricing/format"
import { computeSubscriptionQuote } from "@/lib/pricing/subscription"
import { getDb } from "../db/client"
import { products } from "../db/schema"
import { validateCoupon } from "./coupon-service"
import { readPricingForSlugs } from "./product-pricing-service"

/**
 * Pricing a bag, on the server, from the published tables.
 *
 * This exists so there is exactly one answer to "what does this cost?". The
 * checkout summary, the order that gets written and the amount a gateway is
 * asked to charge all come from this function. A second implementation — even
 * a careful one — is how a customer ends up seeing one figure and being
 * charged another.
 *
 * The browser sends only what a customer is allowed to choose: which product,
 * which configuration, how many instances, which coupon code. It never sends
 * an amount, and no amount it sends would be read.
 */

export interface CartLineRequest {
  productSlug: string
  variantLabel?: string
  quantity: number
  /** The duration × users grid selection. */
  config?: { months: number; users: number }
  /** A per-user, per-month subscription line. */
  subscription?: { months: number; users: number; couponCode?: string }
}

export interface PricedLine {
  productSlug: string
  productTitle: string
  deployment: string
  category: string
  image: string
  durationMonths: number | null
  durationLabel: string
  userCount: number | null
  userLabel: string
  instanceQuantity: number
  /** One instance of this configuration, in whole rupees. */
  unitAmount: number
  lineSubtotal: number
  lineDiscount: number
  /** Subtotal less discount: what this line contributes to the order. */
  lineNet: number
  taxRatePercent: number | null
  taxInclusive: boolean
  /** The tax contained in (or added to) `lineNet`. */
  lineTax: number
  couponCode: string | null
  /** True when the business publishes no price for this combination. */
  requiresQuote: boolean
  /** A test article rather than something the business sells. */
  isDemo: boolean
  /** Everything about how this line was priced, kept for the order snapshot. */
  configuration: Record<string, unknown>
}

export interface PricedCart {
  lines: PricedLine[]
  /** Sum of line subtotals, before discount. */
  subtotal: number
  discount: number
  /** subtotal − discount. */
  net: number
  /** The tax contained in `net`, summed per line at each line's own rate. */
  tax: number
  /** What the customer owes. */
  total: number
  /** Distinct coupon codes that actually reduced something. */
  couponCodes: string[]
  /** Lines the business has not published a price for. */
  quoteOnlyCount: number
  /** The single rate, where every priced line shares one; null when they differ. */
  uniformTaxRatePercent: number | null
  /** Demo articles in the bag, by slug. Empty for an ordinary order. */
  demoSlugs: string[]
}

/** One line per product: a crafted payload cannot count a product twice. */
function collapse(lines: CartLineRequest[]): CartLineRequest[] {
  const bySlug = new Map<string, CartLineRequest>()
  for (const line of lines) {
    const existing = bySlug.get(line.productSlug)
    bySlug.set(
      line.productSlug,
      existing ? { ...existing, quantity: Math.min(100, existing.quantity + line.quantity) } : line
    )
  }
  return [...bySlug.values()]
}

async function readCatalogue(slugs: string[]) {
  if (slugs.length === 0) return {}
  try {
    const rows = await getDb()
      .select({
        slug: products.slug,
        title: products.title,
        deployment: products.deployment,
        category: products.category,
        image: products.primaryImage,
        isDemo: products.isDemo,
      })
      .from(products)
      .where(inArray(products.slug, [...new Set(slugs)]))
    return Object.fromEntries(rows.map((row) => [row.slug, row]))
  } catch {
    return {}
  }
}

export async function priceCart(request: CartLineRequest[]): Promise<PricedCart> {
  const lines = collapse(request)
  const [pricing, catalogue] = await Promise.all([
    readPricingForSlugs(lines.map((line) => line.productSlug)).catch(
      () => ({}) as Awaited<ReturnType<typeof readPricingForSlugs>>
    ),
    readCatalogue(lines.map((line) => line.productSlug)),
  ])

  const priced: PricedLine[] = []
  const couponCodes: string[] = []

  for (const line of lines) {
    const record = pricing[line.productSlug]
    const listing = catalogue[line.productSlug]
    const base = {
      productSlug: line.productSlug,
      productTitle: listing?.title ?? line.productSlug,
      deployment: listing?.deployment ?? "",
      category: listing?.category ?? "",
      image: listing?.image ?? "",
      isDemo: listing?.isDemo ?? false,
      taxRatePercent: record?.taxRatePercent ?? null,
      taxInclusive: record?.taxInclusive ?? true,
    }

    // ── A subscription line prices by its own terms, never by instance count.
    const config = record?.subscription
    if (line.subscription && record?.showPrice && config?.enabled && config.unitAmount !== null) {
      const bare = computeSubscriptionQuote({
        config,
        months: line.subscription.months,
        users: line.subscription.users,
        coupon: null,
        taxRatePercent: record.taxRatePercent,
        taxInclusive: record.taxInclusive,
      })
      if (bare) {
        const check = line.subscription.couponCode
          ? await validateCoupon({
              code: line.subscription.couponCode,
              productSlug: line.productSlug,
              months: bare.months,
              subtotal: bare.subtotal,
            })
          : null
        const quote =
          check?.ok === true
            ? computeSubscriptionQuote({
                config,
                months: line.subscription.months,
                users: line.subscription.users,
                coupon: check.coupon,
                taxRatePercent: record.taxRatePercent,
                taxInclusive: record.taxInclusive,
              }) ?? bare
            : bare

        if (quote.couponCode) couponCodes.push(quote.couponCode)
        priced.push({
          ...base,
          durationMonths: quote.months,
          durationLabel: `${quote.months} month${quote.months === 1 ? "" : "s"}`,
          userCount: quote.users,
          userLabel: `${quote.users} user${quote.users === 1 ? "" : "s"}`,
          instanceQuantity: 1,
          unitAmount: quote.unitAmount,
          lineSubtotal: quote.subtotal,
          lineDiscount: quote.discountTotal,
          lineNet: quote.netAmount,
          lineTax: quote.taxAmount ?? 0,
          couponCode: quote.couponCode,
          requiresQuote: false,
          configuration: {
            kind: "subscription",
            months: quote.months,
            users: quote.users,
            unitAmount: quote.unitAmount,
            durationDiscountPercent: quote.durationDiscountPercent,
            durationDiscount: quote.durationDiscount,
            couponCode: quote.couponCode,
            couponDiscount: quote.couponDiscount,
          },
        })
        continue
      }
    }

    // ── A product sold by configuration is priced from its published cell,
    // and from nothing else.
    //
    // The "from" amount such a product carries is a teaser for a card — the
    // cheapest cell in the grid. It is not a price anything can be bought at.
    // A line that names no configuration therefore becomes quote-only here
    // rather than falling through to the generic path below, where
    // `resolveUnitPrice` would happily return that teaser: a crafted payload
    // omitting `config` would otherwise buy the largest configuration of a
    // ₹1,77,000 system for ₹5,900.
    if (record?.showPrice && sellsByMatrix(record.configuration) && !line.config) {
      priced.push({
        ...base,
        durationMonths: null,
        durationLabel: "",
        userCount: null,
        userLabel: "",
        instanceQuantity: line.quantity,
        unitAmount: 0,
        lineSubtotal: 0,
        lineDiscount: 0,
        lineNet: 0,
        lineTax: 0,
        couponCode: null,
        requiresQuote: true,
        configuration: { kind: "matrix", unconfigured: true },
      })
      continue
    }

    if (line.config && record?.showPrice && sellsByMatrix(record.configuration)) {
      const cell = findCell(record.configuration, line.config.months, line.config.users)
      const chosen = line.config
      const duration = record.configuration.durations.find((entry) => entry.months === chosen.months)
      const tier = record.configuration.userTiers.find((entry) => entry.users === chosen.users)
      if (cell) {
        const lineNet = cell.amount * line.quantity
        priced.push({
          ...base,
          durationMonths: line.config.months,
          durationLabel: duration?.label ?? `${line.config.months} month${line.config.months === 1 ? "" : "s"}`,
          userCount: line.config.users,
          userLabel: tier?.label ?? `${line.config.users} user${line.config.users === 1 ? "" : "s"}`,
          instanceQuantity: line.quantity,
          unitAmount: cell.amount,
          lineSubtotal: lineNet,
          lineDiscount: 0,
          lineNet,
          lineTax: taxAmountFor(lineNet, base.taxRatePercent, base.taxInclusive) ?? 0,
          couponCode: null,
          requiresQuote: false,
          configuration: { kind: "matrix", months: line.config.months, users: line.config.users },
        })
        continue
      }
      // A combination with no published cell is not sold. It is returned as
      // quote-only rather than given a computed figure.
      priced.push({
        ...base,
        durationMonths: line.config.months,
        durationLabel: duration?.label ?? "",
        userCount: line.config.users,
        userLabel: tier?.label ?? "",
        instanceQuantity: line.quantity,
        unitAmount: 0,
        lineSubtotal: 0,
        lineDiscount: 0,
        lineNet: 0,
        lineTax: 0,
        couponCode: null,
        requiresQuote: true,
        configuration: { kind: "matrix", months: line.config.months, users: line.config.users, unpublished: true },
      })
      continue
    }

    // ── Everything else: a flat or variant price, where one is published.
    const unit = resolveUnitPrice(record, line.variantLabel)
    if (unit === null) {
      priced.push({
        ...base,
        durationMonths: null,
        durationLabel: "",
        userCount: null,
        userLabel: "",
        instanceQuantity: line.quantity,
        unitAmount: 0,
        lineSubtotal: 0,
        lineDiscount: 0,
        lineNet: 0,
        lineTax: 0,
        couponCode: null,
        requiresQuote: true,
        configuration: { kind: "flat", variantLabel: line.variantLabel ?? null, unpublished: true },
      })
      continue
    }

    const lineNet = unit * line.quantity
    priced.push({
      ...base,
      durationMonths: null,
      durationLabel: "",
      userCount: null,
      userLabel: "",
      instanceQuantity: line.quantity,
      unitAmount: unit,
      lineSubtotal: lineNet,
      lineDiscount: 0,
      lineNet,
      lineTax: taxAmountFor(lineNet, base.taxRatePercent, base.taxInclusive) ?? 0,
      couponCode: null,
      requiresQuote: false,
      configuration: { kind: "flat", variantLabel: line.variantLabel ?? null },
    })
  }

  const sellable = priced.filter((line) => !line.requiresQuote)
  const subtotal = sellable.reduce((sum, line) => sum + line.lineSubtotal, 0)
  const discount = sellable.reduce((sum, line) => sum + line.lineDiscount, 0)
  const net = sellable.reduce((sum, line) => sum + line.lineNet, 0)
  const tax = sellable.reduce((sum, line) => sum + line.lineTax, 0)

  // Only meaningful when every priced line shares a rate; otherwise the order
  // carries per-line rates and no single headline figure.
  const rates = new Set(sellable.map((line) => line.taxRatePercent))
  const uniformTaxRatePercent = rates.size === 1 ? [...rates][0] : null

  // Inclusive prices already contain their tax; exclusive ones add it.
  const exclusiveTax = sellable
    .filter((line) => !line.taxInclusive)
    .reduce((sum, line) => sum + line.lineTax, 0)

  return {
    lines: priced,
    demoSlugs: priced.filter((line) => line.isDemo).map((line) => line.productSlug),
    subtotal,
    discount,
    net,
    tax,
    total: net + exclusiveTax,
    couponCodes: [...new Set(couponCodes)],
    quoteOnlyCount: priced.length - sellable.length,
    uniformTaxRatePercent,
  }
}
