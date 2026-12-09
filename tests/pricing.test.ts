import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { VERIFIED_PRODUCT_PRICING } from "@/data/catalogue/product-pricing-source"
import { ALL_CATALOGUE_PRODUCTS } from "@/data/catalogue/products-data"
import { productPriceDisplay, resolveUnitPrice, taxLineFor } from "@/lib/pricing/format"
import { EMPTY_CONFIGURATION } from "@/lib/pricing/configuration"
import { EMPTY_SUBSCRIPTION } from "@/lib/pricing/subscription"
import type { ProductPricing } from "@/lib/pricing/types"
import { getDb } from "@/lib/server/db/client"
import { auditLogs, productPricing } from "@/lib/server/db/schema"
import {
  builtInPricingInput,
  ensureProductPricingRows,
  readPricingForSlugs,
  readProductPricingMap,
  saveProductPricing,
} from "@/lib/server/services/product-pricing-service"
import { createAdmin } from "./helpers"

const base = (overrides: Partial<ProductPricing> = {}): ProductPricing => ({
  slug: "test",
  mode: "fixed",
  amount: 5_900,
  currency: "INR",
  label: "Listed price",
  billingPeriod: "",
  taxDisplayText: "",
  taxRatePercent: null,
  taxInclusive: true,
  variants: [],
  subscription: EMPTY_SUBSCRIPTION,
  configuration: EMPTY_CONFIGURATION,
  showPrice: true,
  validUntil: null,
  ...overrides,
})

describe("verified pricing source", () => {
  it("covers every catalogue product exactly once", () => {
    const slugs = ALL_CATALOGUE_PRODUCTS.map((product) => product.slug)
    assert.equal(new Set(slugs).size, slugs.length)
    for (const slug of slugs) assert.ok(VERIFIED_PRODUCT_PRICING[slug], `missing pricing for ${slug}`)
    assert.equal(Object.keys(VERIFIED_PRODUCT_PRICING).length, slugs.length)
  })

  it("never attaches a billing period the source did not state", () => {
    const withPeriod = Object.values(VERIFIED_PRODUCT_PRICING).filter((pricing) => pricing.billingPeriod !== "")
    assert.deepEqual(
      withPeriod.map((pricing) => pricing.slug).sort(),
      [
        "sap-btp-starter-package",
        "sap-dmc",
        "sap-field-service-and-asset-management",
        "sap-iag-consulting-server",
        "sap-signavio-consulting-system-starter-package",
        "sap-success-factor-ecp",
      ]
    )
  })

  it("applies the verified GST rule to every priced product", () => {
    const priced = Object.values(VERIFIED_PRODUCT_PRICING).filter((pricing) => pricing.amount !== null)
    assert.ok(priced.length >= 50)
    for (const pricing of priced) {
      assert.equal(pricing.taxRatePercent, 18)
      assert.equal(pricing.taxInclusive, true)
    }
    // Products with no published figure carry no rate either.
    for (const slug of ["sap-ehsm-with-s-4hana", "sap-fieldglass"]) {
      assert.equal(VERIFIED_PRODUCT_PRICING[slug].taxRatePercent, null)
    }
  })

  it("reproduces every GST figure published on the company's own product pages", () => {
    // Read from six product pages on 2026-12-05. The computed line must match
    // each one exactly, which is what justifies computing it at all.
    const published: [number, string][] = [
      [5_900, "₹900"],
      [1_770, "₹270"],
      [8_260, "₹1,260"],
      [4_720, "₹720"],
      [4_130, "₹630"],
      [106_200, "₹16,200"],
    ]
    for (const [amount, expected] of published) {
      assert.equal(taxLineFor(amount, 18, true), `Price incl. GST (18%) ${expected}`)
    }
    assert.equal(taxLineFor(5_900, null, true), null)
  })

  it("carries the duration options read from each product page", () => {
    const withTerms = Object.values(VERIFIED_PRODUCT_PRICING).filter((pricing) => pricing.variants.length > 0)
    assert.deepEqual(withTerms.map((pricing) => pricing.slug).sort(), [
      "sap-bi-bw-7-5-on-hana",
      "sap-business-one-2608",
      "sap-ecc-6-0-ehp8-ides",
      "sap-hana-xsa-2-7",
      "sap-s-4hana-2025-with-fiori-faa",
    ])
    // On every page sampled the one-month option equalled the headline price,
    // which is what established that an option is a total, not an add-on.
    for (const pricing of withTerms) {
      const oneMonth = pricing.variants.find((variant) => variant.label.startsWith("1 Month"))
      assert.ok(oneMonth, `${pricing.slug} has no one-month term`)
      assert.equal(oneMonth.amount, pricing.amount, `${pricing.slug} headline should equal its one-month term`)
    }
  })

  it("publishes no duration for SAP Learning Hub until the entitlement is confirmed", () => {
    const pricing = VERIFIED_PRODUCT_PRICING["sap-learning-hub-partner-edition"]
    assert.equal(pricing.billingPeriod, "")
    assert.equal(productPriceDisplay(pricing).period, null)
    assert.equal(pricing.amount, 106_200)
  })

  it("leaves unlisted and zero-priced products on quote", () => {
    for (const slug of ["sap-ehsm-with-s-4hana", "sap-fieldglass"]) {
      assert.equal(VERIFIED_PRODUCT_PRICING[slug].mode, "quote")
      assert.equal(VERIFIED_PRODUCT_PRICING[slug].amount, null)
    }
  })
})

describe("price presentation", () => {
  it("shows a period only when one is stored", () => {
    assert.equal(productPriceDisplay(base()).period, null)
    assert.equal(productPriceDisplay(base({ billingPeriod: "3 months" })).period, "for 3 months")
  })

  it("falls back to a quote rather than rendering an empty amount", () => {
    for (const pricing of [base({ mode: "fixed", amount: null }), base({ showPrice: false }), base({ mode: "quote" })]) {
      const display = productPriceDisplay(pricing)
      assert.equal(display.hasAmount, false)
      assert.equal(display.amountInBase, null)
      assert.ok(display.callToAction)
    }
    assert.equal(productPriceDisplay(base({ mode: "contact" })).callToAction, "Contact for pricing")
  })

  it("prefixes a configurable product with From and uses its lowest option", () => {
    const pricing = base({
      mode: "from",
      amount: null,
      variants: [
        { label: "3 Month", amount: 9_440 },
        { label: "1 Month", amount: 4_130 },
      ],
    })
    const display = productPriceDisplay(pricing)
    assert.equal(display.prefix, "From")
    assert.equal(display.amountInBase, 4_130)
  })
})

describe("unit price resolution", () => {
  const configurable = base({
    mode: "from",
    amount: 4_130,
    variants: [
      { label: "1 Month · 1 User", amount: 4_130 },
      { label: "3 Month · 1 User", amount: 9_440 },
    ],
  })

  it("uses the chosen configuration", () => {
    assert.equal(resolveUnitPrice(configurable, "3 Month · 1 User"), 9_440)
  })

  it("refuses an unknown configuration instead of charging the base amount", () => {
    assert.equal(resolveUnitPrice(configurable, "7 Month · 40 Users"), null)
  })

  it("returns null for quote, hidden and missing records", () => {
    assert.equal(resolveUnitPrice(base({ mode: "quote" })), null)
    assert.equal(resolveUnitPrice(base({ showPrice: false })), null)
    assert.equal(resolveUnitPrice(undefined), null)
  })
})

describe("stored product pricing", () => {
  it("seeds the verified figures, then serves and audits an administrator's change", async () => {
    const admin = await createAdmin("super")
    const db = getDb()
    await ensureProductPricingRows(db)

    const slug = "sap-ecc-6-0-ehp8-ides"
    const before = await readProductPricingMap()
    assert.equal(before[slug].amount, 1_770)

    await saveProductPricing(admin, { ...builtInPricingInput(slug), priceAmount: 2_360, pricingNotes: "Owner confirmed 2026-12-04." })

    const after = await readProductPricingMap()
    assert.equal(after[slug].amount, 2_360)

    // The public map never carries the internal note.
    assert.equal("pricingNotes" in after[slug], false)

    // Checkout reads the same authoritative figure.
    const forCheckout = await readPricingForSlugs([slug])
    assert.equal(resolveUnitPrice(forCheckout[slug]), 2_360)

    const [entry] = await db.select().from(auditLogs).where(eq(auditLogs.entityId, slug)).orderBy(auditLogs.id)
    assert.equal(entry.action, "product_pricing.updated")
    assert.match(entry.summary, /from ₹1,770 \(lowest of 4 terms\) to ₹2,360 \(lowest of 4 terms\)/)
    assert.equal((entry.metadata.previous as { amount: number }).amount, 1_770)
    assert.equal((entry.metadata.next as { amount: number }).amount, 2_360)

    // Restore the verified figure so the suite stays repeatable.
    await saveProductPricing(admin, builtInPricingInput(slug))
    await db.delete(productPricing).where(eq(productPricing.productSlug, slug))
  })

  it("withdraws a price whose validity date has passed", async () => {
    const admin = await createAdmin("super")
    const slug = "sap-scm-7-4"
    await saveProductPricing(admin, { ...builtInPricingInput(slug), validUntil: "2020-01-01" })
    const map = await readProductPricingMap()
    assert.equal(map[slug].showPrice, false)
    assert.equal(productPriceDisplay(map[slug]).callToAction, "Request a quote")
    await getDb().delete(productPricing).where(eq(productPricing.productSlug, slug))
  })
})
