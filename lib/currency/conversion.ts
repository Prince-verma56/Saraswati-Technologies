import { divideRoundHalfUp, parseDecimalToScaled, pow10 } from "./money"
import type { ConversionFailure, CurrencyCatalogue, CurrencyConfig, ExchangeRate, Money } from "./types"

/** Decimals the rate column carries. Must match `numeric(20, 10)` in the schema. */
export const RATE_SCALE = 10

export type ConversionResult = { ok: true; money: Money } | { ok: false; reason: ConversionFailure }

/**
 * Converts an amount into another currency.
 *
 * The rate convention is fixed: `rate` is how many units of the target one unit
 * of the base buys, so the arithmetic is a single multiplication. It is done
 * entirely in bigints — the rate becomes a scaled integer, the product is
 * divided back down, and the result is rounded once, explicitly.
 *
 * It takes the ORIGINAL base amount every time. A converted value is never an
 * input, so no figure on the site is ever converted twice.
 */
export function convertMoney(amount: Money, rate: ExchangeRate, from: CurrencyConfig, to: CurrencyConfig): Money {
  if (amount.code !== from.code) throw new RangeError(`Amount is ${amount.code}, not ${from.code}`)
  if (rate.baseCode !== from.code || rate.targetCode !== to.code) {
    throw new RangeError(`Rate is ${rate.baseCode}→${rate.targetCode}, not ${from.code}→${to.code}`)
  }

  const scaledRate = parseDecimalToScaled(rate.rate, RATE_SCALE)
  if (scaledRate <= 0n) throw new RangeError("An exchange rate must be positive")

  // Minor units may differ between currencies (paise and yen are not alike),
  // so the product is shifted by the difference before it is rounded.
  const digitShift = to.minorUnitDigits - from.minorUnitDigits
  const numerator = amount.minor * scaledRate * (digitShift > 0 ? pow10(digitShift) : 1n)
  const denominator = pow10(RATE_SCALE) * (digitShift < 0 ? pow10(-digitShift) : 1n)

  return { minor: divideRoundHalfUp(numerator, denominator), code: to.code }
}

/**
 * True when a rate is older than the configured validity window.
 *
 * Server-side only: it reads the clock, which a render must not do. The result
 * travels to the client as `ExchangeRate.isStale`.
 */
export function isRateStale(rate: Pick<ExchangeRate, "effectiveAt">, validityHours: number, now: Date = new Date()): boolean {
  const effective = Date.parse(rate.effectiveAt)
  if (Number.isNaN(effective)) return true
  return now.getTime() - effective > validityHours * 3_600_000
}

/**
 * The display amount for a canonical base-currency price.
 *
 * Returns a failure rather than a number whenever it cannot be certain: no
 * rate, an unknown currency, or a stale rate under a `hide` policy. **A missing
 * rate never falls back to 1**, because that would quietly present a rupee
 * figure under a dollar sign.
 */
export function displayAmount(baseMinor: bigint, targetCode: string, catalogue: CurrencyCatalogue): ConversionResult {
  const { settings, currencies, rates } = catalogue
  const base = currencies.find((currency) => currency.code === settings.baseCode)
  const target = currencies.find((currency) => currency.code === targetCode)
  if (!base || !target || !target.isEnabled) return { ok: false, reason: "unknown-currency" }

  if (target.code === base.code) return { ok: true, money: { minor: baseMinor, code: base.code } }

  const rate = rates[target.code]
  if (!rate) return { ok: false, reason: "no-rate" }
  // Staleness was decided on the server; nothing here reads the clock.
  if (settings.staleRatePolicy === "hide" && rate.isStale) return { ok: false, reason: "rate-stale" }

  return { ok: true, money: convertMoney({ minor: baseMinor, code: base.code }, rate, base, target) }
}
