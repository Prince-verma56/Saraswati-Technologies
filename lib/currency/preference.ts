import type { CurrencyCatalogue } from "./types"

/**
 * The visitor's display-currency preference.
 *
 * A cookie rather than localStorage, so the server renders the right currency
 * on the first paint instead of rendering rupees and letting the client
 * correct it. It holds nothing but an ISO code and is not used for anything
 * security-sensitive, so it is readable by both sides.
 */
export const CURRENCY_COOKIE = "st_display_currency"
export const CURRENCY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/**
 * Resolves a raw cookie value against what is actually available.
 *
 * A code that is unknown, disabled, or has no published rate falls back to the
 * base currency — so withdrawing a rate immediately returns every visitor who
 * had chosen it to rupees, rather than leaving them on a currency the site can
 * no longer convert.
 */
export function resolveCurrencyCode(raw: string | undefined, catalogue: CurrencyCatalogue): string {
  const base = catalogue.settings.baseCode
  if (!raw) return catalogue.settings.defaultDisplayCode || base
  const code = raw.trim().toUpperCase()
  if (code === base) return base
  const currency = catalogue.currencies.find((entry) => entry.code === code)
  if (!currency || !currency.isEnabled) return base
  return catalogue.rates[code] ? code : base
}

/** Codes a visitor may actually pick: the base, plus any with a published rate. */
export function selectableCurrencies(catalogue: CurrencyCatalogue): string[] {
  const base = catalogue.settings.baseCode
  return catalogue.currencies
    .filter((currency) => currency.isEnabled && (currency.code === base || Boolean(catalogue.rates[currency.code])))
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((currency) => currency.code)
}

/**
 * Currencies that exist and are enabled but cannot be converted right now, with
 * the reason. The dropdown shows these as unavailable rather than hiding them,
 * so a visitor looking for dollars learns why they are not on offer.
 */
export function unavailableCurrencies(catalogue: CurrencyCatalogue): { code: string; name: string; reason: "no-rate" }[] {
  const base = catalogue.settings.baseCode
  return catalogue.currencies
    .filter((currency) => currency.isEnabled && currency.code !== base && !catalogue.rates[currency.code])
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((currency) => ({ code: currency.code, name: currency.name, reason: "no-rate" as const }))
}

/** Broadcast when the preference changes, so every price surface re-reads. */
export const CURRENCY_CHANGE_EVENT = "saraswati:currency-change"

export function subscribeToCurrencyCookie(onChange: () => void): () => void {
  window.addEventListener(CURRENCY_CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CURRENCY_CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** The raw cookie value, or an empty string. Validated by `resolveCurrencyCode`. */
export function readCurrencyCookie(): string {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CURRENCY_COOKIE}=([^;]*)`))
  return match ? decodeURIComponent(match[1]).toUpperCase() : ""
}
