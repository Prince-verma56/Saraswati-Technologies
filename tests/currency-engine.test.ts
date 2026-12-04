import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { convertMoney, displayAmount, isRateStale, RATE_SCALE } from "@/lib/currency/conversion"
import { formatIndicative, formatMoney } from "@/lib/currency/formatter"
import { addMoney, divideRoundHalfUp, fromMajor, multiplyMoney, parseDecimalToScaled } from "@/lib/currency/money"
import type { CurrencyCatalogue, CurrencyConfig, ExchangeRate } from "@/lib/currency/types"

const INR: CurrencyConfig = { code: "INR", name: "Indian Rupee", symbol: "₹", locale: "en-IN", decimalDigits: 0, minorUnitDigits: 2, isEnabled: true, displayOrder: 0 }
const USD: CurrencyConfig = { code: "USD", name: "US Dollar", symbol: "$", locale: "en-US", decimalDigits: 2, minorUnitDigits: 2, isEnabled: true, displayOrder: 1 }
const EUR: CurrencyConfig = { code: "EUR", name: "Euro", symbol: "€", locale: "en-IE", decimalDigits: 2, minorUnitDigits: 2, isEnabled: true, displayOrder: 2 }
const GBP: CurrencyConfig = { code: "GBP", name: "Pound Sterling", symbol: "£", locale: "en-GB", decimalDigits: 2, minorUnitDigits: 2, isEnabled: true, displayOrder: 3 }
/** Zero minor units, to prove the digit shift is handled rather than assumed. */
const JPY: CurrencyConfig = { code: "JPY", name: "Japanese Yen", symbol: "¥", locale: "en-US", decimalDigits: 0, minorUnitDigits: 0, isEnabled: true, displayOrder: 4 }

const rate = (target: string, value: string, effectiveAt = "2026-12-04T00:00:00.000Z", isStale = false): ExchangeRate => ({
  baseCode: "INR",
  targetCode: target,
  rate: value,
  effectiveAt,
  provenance: "owner",
  notes: "",
  isStale,
})

// The rates migrated into currency_rates, in the stored convention.
const RATES = {
  USD: rate("USD", "0.0107550011"),
  EUR: rate("EUR", "0.0099571841"),
  GBP: rate("GBP", "0.0083056478"),
}

const catalogue: CurrencyCatalogue = {
  settings: { baseCode: "INR", defaultDisplayCode: "INR", rateValidityHours: 720, staleRatePolicy: "show_with_notice" },
  currencies: [INR, USD, EUR, GBP],
  rates: RATES,
}

describe("exact money arithmetic", () => {
  it("rounds half away from zero, in both directions", () => {
    assert.equal(divideRoundHalfUp(5n, 2n), 3n)
    assert.equal(divideRoundHalfUp(4n, 2n), 2n)
    assert.equal(divideRoundHalfUp(3n, 2n), 2n)
    assert.equal(divideRoundHalfUp(-5n, 2n), -3n)
    assert.throws(() => divideRoundHalfUp(1n, 0n), RangeError)
  })

  it("parses a rate string without it ever becoming a float", () => {
    assert.equal(parseDecimalToScaled("0.0107550011", RATE_SCALE), 107550011n)
    assert.equal(parseDecimalToScaled("1", RATE_SCALE), 10_000_000_000n)
    // More precision than the column holds is rounded, not truncated.
    assert.equal(parseDecimalToScaled("0.00000000005", RATE_SCALE), 1n)
    assert.throws(() => parseDecimalToScaled("not a number", RATE_SCALE), RangeError)
  })

  it("holds rupees as paise", () => {
    assert.equal(fromMajor(5_900, INR).minor, 590_000n)
    assert.equal(fromMajor(767_000, INR).minor, 76_700_000n)
  })

  it("stays exact at an amount where floats drift", () => {
    // 0.1 + 0.2 !== 0.3 as floats; as minor units it is simply 30.
    const sum = addMoney(fromMajor(0.1, USD), fromMajor(0.2, USD))
    assert.equal(sum.minor, 30n)
    assert.equal(formatMoney(sum, USD), "$0.30")
  })

  it("multiplies only by whole quantities", () => {
    assert.equal(multiplyMoney(fromMajor(5_900, INR), 3).minor, 1_770_000n)
    assert.throws(() => multiplyMoney(fromMajor(5_900, INR), 1.5), RangeError)
  })
})

describe("conversion", () => {
  it("converts the catalogue's own prices to exact expected strings", () => {
    const cases: [number, string, string, CurrencyConfig][] = [
      [5_900, "USD", "$63.45", USD],
      [5_900, "EUR", "€58.75", EUR],
      [5_900, "GBP", "£49.00", GBP],
      [1_770, "USD", "$19.04", USD],
      [106_200, "USD", "$1,142.18", USD],
      [767_000, "EUR", "€7,637.16", EUR],
    ]
    for (const [rupees, code, expected, config] of cases) {
      const result = displayAmount(fromMajor(rupees, INR).minor, code, catalogue)
      assert.ok(result.ok, `${rupees} to ${code} should convert`)
      assert.equal(formatMoney(result.money, config), expected, `₹${rupees} → ${code}`)
    }
  })

  it("returns the base amount untouched when the target is the base", () => {
    const result = displayAmount(fromMajor(5_900, INR).minor, "INR", catalogue)
    assert.ok(result.ok)
    assert.equal(result.money.minor, 590_000n)
    assert.equal(formatMoney(result.money, INR), "₹5,900")
  })

  it("never converts an already converted amount", () => {
    // Converting twice must not equal converting once — the engine always
    // starts from the canonical base amount, so this is the guard against a
    // caller feeding a display value back in.
    const once = displayAmount(fromMajor(5_900, INR).minor, "USD", catalogue)
    assert.ok(once.ok)
    const twice = convertMoney({ minor: once.money.minor, code: "INR" }, RATES.USD, INR, USD)
    assert.notEqual(twice.minor, once.money.minor)
  })

  it("handles a currency with different minor units", () => {
    const yenCatalogue: CurrencyCatalogue = {
      ...catalogue,
      currencies: [INR, JPY],
      rates: { JPY: rate("JPY", "1.8000000000") },
    }
    // ₹5,900 × 1.8 = ¥10,620, and yen has no minor unit at all.
    const result = displayAmount(fromMajor(5_900, INR).minor, "JPY", yenCatalogue)
    assert.ok(result.ok)
    assert.equal(result.money.minor, 10_620n)
    assert.equal(formatMoney(result.money, JPY), "¥10,620")
  })

  it("refuses a conversion it cannot make, rather than assuming a rate of 1", () => {
    const missing = displayAmount(fromMajor(5_900, INR).minor, "EUR", { ...catalogue, rates: {} })
    assert.equal(missing.ok, false)
    assert.equal(missing.ok === false && missing.reason, "no-rate")

    const unknown = displayAmount(fromMajor(5_900, INR).minor, "AUD", catalogue)
    assert.equal(unknown.ok === false && unknown.reason, "unknown-currency")

    const disabled = displayAmount(fromMajor(5_900, INR).minor, "USD", {
      ...catalogue,
      currencies: [INR, { ...USD, isEnabled: false }],
    })
    assert.equal(disabled.ok === false && disabled.reason, "unknown-currency")
  })

  it("rejects a rate pointing the wrong way", () => {
    assert.throws(() => convertMoney(fromMajor(5_900, INR), RATES.USD, INR, EUR), RangeError)
    assert.throws(() => convertMoney(fromMajor(5_900, USD), RATES.USD, INR, USD), RangeError)
  })
})

describe("rate staleness", () => {
  const now = new Date("2026-12-20T00:00:00.000Z")

  it("measures age against the configured window", () => {
    assert.equal(isRateStale(rate("USD", "0.01", "2026-12-19T00:00:00.000Z"), 720, now), false)
    assert.equal(isRateStale(rate("USD", "0.01", "2026-10-01T00:00:00.000Z"), 720, now), true)
    // 24 hours, the brief's example: a manual rate from 16 days ago is stale.
    assert.equal(isRateStale(rate("USD", "0.01", "2026-12-04T00:00:00.000Z"), 24, now), true)
  })

  it("keeps a stale rate visible under the show-with-notice policy", () => {
    // Staleness is stamped on the rate by the server, so the engine reads a
    // fact rather than the clock.
    const old = { ...catalogue, rates: { USD: rate("USD", "0.0107550011", "2026-01-01T00:00:00.000Z", true) } }
    assert.equal(displayAmount(fromMajor(5_900, INR).minor, "USD", old).ok, true)
    const hiding: CurrencyCatalogue = { ...old, settings: { ...old.settings, staleRatePolicy: "hide" } }
    const hidden = displayAmount(fromMajor(5_900, INR).minor, "USD", hiding)
    assert.equal(hidden.ok === false && hidden.reason, "rate-stale")
  })
})

describe("formatting", () => {
  it("uses each currency's own locale and decimal count", () => {
    assert.equal(formatMoney(fromMajor(106_200, INR), INR), "₹1,06,200")
    assert.equal(formatMoney(fromMajor(1_057, EUR), EUR), "€1,057.00")
    assert.equal(formatMoney(fromMajor(1_057, GBP), GBP), "£1,057.00")
    assert.equal(formatIndicative(fromMajor(63.45, USD), USD), "≈ $63.45")
  })
})
