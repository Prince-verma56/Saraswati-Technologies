import { toMajorNumber } from "./money"
import type { CurrencyConfig, Money } from "./types"

/**
 * Formatting. `Intl.NumberFormat` only — no external service, and no hand-rolled
 * separator logic.
 *
 * Each currency carries its own locale and decimal count, so rupees keep Indian
 * digit grouping and whole amounts (₹1,06,200) while dollars, euros and pounds
 * show two decimals with the symbol leading ($63.45, €58.75, £49.00). A
 * German locale would render €1,057 as "1.057 €", which an English reader
 * scans as one-point-oh-five-seven — hence English locales throughout.
 */
const cache = new Map<string, Intl.NumberFormat>()

function formatterFor(config: CurrencyConfig): Intl.NumberFormat {
  const key = `${config.locale}:${config.code}:${config.decimalDigits}`
  let formatter = cache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(config.locale, {
      style: "currency",
      currency: config.code,
      minimumFractionDigits: config.decimalDigits,
      maximumFractionDigits: config.decimalDigits,
    })
    cache.set(key, formatter)
  }
  return formatter
}

/** "₹5,900" · "$63.45". The number reaches a float only at this last step. */
export function formatMoney(money: Money, config: CurrencyConfig): string {
  if (money.code !== config.code) throw new RangeError(`Amount is ${money.code}, not ${config.code}`)
  return formatterFor(config).format(toMajorNumber(money, config))
}

/** The marker that separates an indicative conversion from the invoiced figure. */
export function formatIndicative(money: Money, config: CurrencyConfig): string {
  return `≈ ${formatMoney(money, config)}`
}
