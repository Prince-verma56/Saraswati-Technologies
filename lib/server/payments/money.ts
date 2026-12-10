import "server-only"
import type { CurrencyCatalogue, ExchangeRate } from "@/lib/currency/types"

/**
 * Turning a rupee total into what a gateway will actually be asked to charge.
 *
 * Three rules, and the third is the one that matters.
 *
 *  1. **INR is canonical.** Every figure in the pricing engine, the order rows
 *     and the invoice is whole rupees. Conversion happens once, here, at the
 *     boundary with a provider that cannot take rupees.
 *
 *  2. **Providers speak minor units.** Razorpay wants paise, PayPal wants a
 *     decimal string. Rounding happens once, on the way out, so a total can
 *     never drift by repeated conversion.
 *
 *  3. **A rate is never invented.** Conversion uses a *published* rate from
 *     the currency tables and nothing else. No fallback constant, no live
 *     lookup, no "about 83". If there is no published rate, or it is stale, or
 *     it came from an outside source nobody has verified, conversion fails and
 *     the customer is not offered that provider — because the alternative is
 *     charging somebody a number we made up.
 */

/** Currencies whose minor unit is not 1/100. Kept short and explicit. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "ISK"])
const THREE_DECIMAL = new Set(["BHD", "JOD", "KWD", "OMR", "TND"])

export function minorUnitDigits(code: string): number {
  const upper = code.toUpperCase()
  if (ZERO_DECIMAL.has(upper)) return 0
  if (THREE_DECIMAL.has(upper)) return 3
  return 2
}

/** A whole amount in `code` as its minor-unit integer. */
export function toMinorUnits(amount: number, code: string): number {
  return Math.round(amount * 10 ** minorUnitDigits(code))
}

/** A minor-unit integer back to a decimal string, as a provider wants it. */
export function fromMinorUnits(minor: number, code: string): string {
  const digits = minorUnitDigits(code)
  return (minor / 10 ** digits).toFixed(digits)
}

export interface ConversionSuccess {
  ok: true
  currency: string
  /** The charge, in the target currency's minor unit. */
  amountMinor: number
  /** Decimal string for a provider that wants one, e.g. "2360.45". */
  amountDecimal: string
  rate: number
  provenance: ExchangeRate["provenance"]
  effectiveAt: string
}

export interface ConversionFailure {
  ok: false
  reason: "same_currency" | "no_published_rate" | "stale_rate" | "unverified_rate" | "invalid_amount"
  message: string
}

export type Conversion = ConversionSuccess | ConversionFailure

export interface ConvertOptions {
  /**
   * Whether a rate imported from an outside reference may be used to charge.
   *
   * Default false, deliberately. The currency tables mark such a rate
   * `external_unverified`, and showing a visitor an approximate price is a
   * very different act from taking their money at it. Charging requires a rate
   * an owner has verified.
   */
  allowUnverifiedRate?: boolean
}

/**
 * Converts a rupee total for a provider.
 *
 * `catalogue` is the published catalogue — the same one the public site reads,
 * so a customer is charged at the rate the site showed them.
 */
export function convertFromBase(
  amountInBase: number,
  targetCode: string,
  catalogue: CurrencyCatalogue,
  options: ConvertOptions = {}
): Conversion {
  const target = targetCode.toUpperCase()
  const base = catalogue.settings.baseCode.toUpperCase()

  if (!Number.isFinite(amountInBase) || amountInBase <= 0) {
    return { ok: false, reason: "invalid_amount", message: "The amount to charge is not a positive number." }
  }

  if (target === base) {
    return { ok: false, reason: "same_currency", message: `${target} is the base currency; no conversion is needed.` }
  }

  const rate = catalogue.rates[target]
  if (!rate) {
    return {
      ok: false,
      reason: "no_published_rate",
      message: `No published ${base}→${target} rate. Publish one in Admin → Currencies before charging in ${target}.`,
    }
  }

  if (rate.isStale) {
    return {
      ok: false,
      reason: "stale_rate",
      message: `The published ${base}→${target} rate is out of date. Refresh it before charging in ${target}.`,
    }
  }

  if (rate.provenance === "external_unverified" && !options.allowUnverifiedRate) {
    return {
      ok: false,
      reason: "unverified_rate",
      message:
        `The ${base}→${target} rate came from an outside reference and has not been verified by an owner. ` +
        `It may be displayed, but it may not be used to charge a customer.`,
    }
  }

  const numericRate = Number(rate.rate)
  if (!Number.isFinite(numericRate) || numericRate <= 0) {
    return { ok: false, reason: "no_published_rate", message: `The stored ${base}→${target} rate is not usable.` }
  }

  const amountMinor = toMinorUnits(amountInBase * numericRate, target)
  if (amountMinor <= 0) {
    return { ok: false, reason: "invalid_amount", message: "The converted amount rounds to zero." }
  }

  return {
    ok: true,
    currency: target,
    amountMinor,
    amountDecimal: fromMinorUnits(amountMinor, target),
    rate: numericRate,
    provenance: rate.provenance,
    effectiveAt: rate.effectiveAt,
  }
}
