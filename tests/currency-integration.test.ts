import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { eq } from "drizzle-orm"
import { displayAmount } from "@/lib/currency/conversion"
import { formatMoney } from "@/lib/currency/formatter"
import { fromMajor } from "@/lib/currency/money"
import { resolveCurrencyCode, selectableCurrencies, unavailableCurrencies } from "@/lib/currency/preference"
import { productPriceDisplay } from "@/lib/pricing/format"
import { getDb } from "@/lib/server/db/client"
import { currencyRates } from "@/lib/server/db/schema"
import { readPublicCurrencyCatalogue, saveExchangeRate, unpublishExchangeRate } from "@/lib/server/services/currency-service"
import { ensureProductPricingRows, readProductPricingMap } from "@/lib/server/services/product-pricing-service"
import { createAdmin } from "./helpers"

/**
 * The reported bug: the navbar said USD while /products/sap-s-4hana-mdg
 * rendered ₹5,900. These exercise the whole path — pricing record, published
 * rate, catalogue, conversion, formatting — rather than the engine alone,
 * because the engine was already correct when the bug was live.
 */
const MDG = "sap-s-4hana-mdg"

describe("SAP MDG currency regression", () => {
  it("renders rupees while no USD rate is published, and dollars once one is", async () => {
    const admin = await createAdmin("super")
    const db = getDb()
    await ensureProductPricingRows(db)

    const pricing = (await readProductPricingMap())[MDG]
    const display = productPriceDisplay(pricing)
    assert.equal(display.hasAmount, true)
    // The canonical price is rupees and stays rupees, whatever is displayed.
    assert.equal(display.amountInBase, 5_900)

    // 1. No published rate — USD cannot be selected and prices stay in rupees.
    await db.delete(currencyRates).where(eq(currencyRates.targetCode, "USD"))
    const before = await readPublicCurrencyCatalogue()
    assert.equal(selectableCurrencies(before).includes("USD"), false)
    assert.ok(unavailableCurrencies(before).some((entry) => entry.code === "USD"))
    // A cookie asking for USD is refused rather than honoured with a bad figure.
    assert.equal(resolveCurrencyCode("USD", before), "INR")
    const refused = displayAmount(fromMajor(display.amountInBase!, before.currencies[0]).minor, "USD", before)
    assert.equal(refused.ok, false)

    // 2. A Super Admin publishes a rate.
    await saveExchangeRate(admin, {
      targetCode: "USD",
      rate: "0.0107550011",
      effectiveAt: new Date().toISOString().slice(0, 10),
      notes: "Regression test",
      publish: true,
    })

    const after = await readPublicCurrencyCatalogue()
    assert.equal(selectableCurrencies(after).includes("USD"), true)
    assert.equal(resolveCurrencyCode("USD", after), "USD")

    const base = after.currencies.find((entry) => entry.code === "INR")!
    const usd = after.currencies.find((entry) => entry.code === "USD")!
    const converted = displayAmount(fromMajor(display.amountInBase!, base).minor, "USD", after)
    assert.ok(converted.ok, "USD must convert once a rate is published")

    const text = formatMoney(converted.money, usd)
    // The bug was that this read "₹5,900".
    assert.equal(text, "$63.45")
    assert.ok(!text.includes("₹"), "the converted price must not be in rupees")

    // 3. The canonical record is untouched by any of it.
    assert.equal((await readProductPricingMap())[MDG].amount, 5_900)

    // 4. Withdrawing the rate returns everyone to rupees immediately.
    await unpublishExchangeRate(admin, "USD")
    const withdrawn = await readPublicCurrencyCatalogue()
    assert.equal(selectableCurrencies(withdrawn).includes("USD"), false)
    assert.equal(resolveCurrencyCode("USD", withdrawn), "INR")
  })

  it("converts the tax line from the same canonical amount", async () => {
    const pricing = (await readProductPricingMap())[MDG]
    const display = productPriceDisplay(pricing)
    // ₹5,900 inclusive of 18% GST is ₹900 — unchanged by display currency.
    assert.equal(display.taxAmountInBase, 900)
    assert.equal(display.taxRatePercent, 18)
  })

  it("keeps an unverified rate off the public catalogue", async () => {
    const admin = await createAdmin("super")
    await saveExchangeRate(admin, {
      targetCode: "EUR",
      rate: "0.0099571841",
      effectiveAt: new Date().toISOString().slice(0, 10),
      notes: "Saved but not published",
      publish: false,
    })
    const catalogue = await readPublicCurrencyCatalogue()
    assert.equal(catalogue.rates.EUR, undefined, "a draft rate must not reach the public catalogue")
    assert.equal(selectableCurrencies(catalogue).includes("EUR"), false)
  })
})

describe("currency preference", () => {
  it("falls back to the base currency for anything it cannot honour", async () => {
    const catalogue = await readPublicCurrencyCatalogue()
    assert.equal(resolveCurrencyCode(undefined, catalogue), "INR")
    assert.equal(resolveCurrencyCode("", catalogue), "INR")
    assert.equal(resolveCurrencyCode("ZZZ", catalogue), "INR")
    assert.equal(resolveCurrencyCode("inr", catalogue), "INR")
  })
})
