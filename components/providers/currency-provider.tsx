"use client"

import * as React from "react"
import { displayAmount } from "@/lib/currency/conversion"
import { formatMoney } from "@/lib/currency/formatter"
import { fromMajor } from "@/lib/currency/money"
import { CURRENCY_COOKIE, CURRENCY_COOKIE_MAX_AGE, readCurrencyCookie, selectableCurrencies, subscribeToCurrencyCookie, unavailableCurrencies } from "@/lib/currency/preference"
import { CURRENCY_CHANGE_EVENT } from "@/lib/currency/preference"
import type { ConversionFailure, CurrencyCatalogue, CurrencyConfig } from "@/lib/currency/types"

/**
 * What a price surface gets back. `isConverted` separates an indicative figure
 * from the invoiced one, so components can mark it without knowing any of the
 * conversion rules.
 */
export interface PriceText {
  text: string
  isConverted: boolean
  failure: ConversionFailure | null
}

interface CurrencyContextValue {
  /** The currency in force. Always a currency that can actually be rendered. */
  currency: CurrencyConfig
  base: CurrencyConfig
  setCurrency: (code: string) => void
  catalogue: CurrencyCatalogue
  selectable: CurrencyConfig[]
  unavailable: { code: string; name: string; reason: "no-rate" }[]
  /** Formats a canonical base-currency amount into the selected currency. */
  price: (amountInBaseMajor: number | null | undefined) => PriceText | null
  /** The base-currency string, for places that must always show the invoiced figure. */
  basePrice: (amountInBaseMajor: number) => string
  isStale: boolean
  effectiveAt: string | null
}

const CurrencyContext = React.createContext<CurrencyContextValue | null>(null)

/**
 * One currency state for the whole site.
 *
 * The catalogue and the initial code come from the server, so the first paint
 * is already correct and there is no hydration mismatch. Conversion happens
 * here from the canonical base amount every time — a converted value is never
 * stored and never fed back in.
 */
export function CurrencyProvider({
  catalogue,
  initialCode,
  children,
}: {
  catalogue: CurrencyCatalogue
  initialCode: string
  children: React.ReactNode
}) {
  /**
   * The preference is a cookie, which is an external store rather than React
   * state — so it is read through `useSyncExternalStore`. The server snapshot
   * is whatever the server rendered, so hydration matches exactly; the client
   * snapshot is the cookie, applied on the first commit. Every mounted price
   * stays in step, including across tabs.
   */
  const stored = React.useSyncExternalStore(subscribeToCurrencyCookie, readCurrencyCookie, () => initialCode)
  const code = stored || initialCode

  const selectableCodes = React.useMemo(() => selectableCurrencies(catalogue), [catalogue])
  const effectiveCode = selectableCodes.includes(code) ? code : catalogue.settings.baseCode

  const byCode = React.useMemo(() => new Map(catalogue.currencies.map((entry) => [entry.code, entry])), [catalogue])
  const base = byCode.get(catalogue.settings.baseCode) ?? catalogue.currencies[0]
  const currency = byCode.get(effectiveCode) ?? base

  const setCurrency = React.useCallback((next: string) => {
    document.cookie = `${CURRENCY_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=${CURRENCY_COOKIE_MAX_AGE}; samesite=lax`
    // Tells every mounted price surface, in this tab and any other, to re-read.
    window.dispatchEvent(new Event(CURRENCY_CHANGE_EVENT))
  }, [])

  const rate = effectiveCode === base.code ? null : catalogue.rates[effectiveCode] ?? null
  const isStale = rate?.isStale ?? false

  const price = React.useCallback(
    (amountInBaseMajor: number | null | undefined): PriceText | null => {
      if (amountInBaseMajor === null || amountInBaseMajor === undefined || !Number.isFinite(amountInBaseMajor)) return null
      // Every conversion starts from the canonical base amount.
      const baseMinor = fromMajor(amountInBaseMajor, base).minor
      const result = displayAmount(baseMinor, currency.code, catalogue)
      if (!result.ok) {
        return { text: formatMoney({ minor: baseMinor, code: base.code }, base), isConverted: false, failure: result.reason }
      }
      return { text: formatMoney(result.money, currency), isConverted: currency.code !== base.code, failure: null }
    },
    [base, catalogue, currency]
  )

  const basePrice = React.useCallback(
    (amountInBaseMajor: number) => formatMoney(fromMajor(amountInBaseMajor, base), base),
    [base]
  )

  const value = React.useMemo<CurrencyContextValue>(
    () => ({
      currency,
      base,
      setCurrency,
      catalogue,
      selectable: selectableCodes.flatMap((entry) => byCode.get(entry) ?? []),
      unavailable: unavailableCurrencies(catalogue),
      price,
      basePrice,
      isStale,
      effectiveAt: rate?.effectiveAt ?? null,
    }),
    [currency, base, setCurrency, catalogue, selectableCodes, byCode, price, basePrice, isStale, rate]
  )

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency(): CurrencyContextValue {
  const context = React.useContext(CurrencyContext)
  if (!context) throw new Error("useCurrency must be used inside CurrencyProvider")
  return context
}

/**
 * For chrome that may legitimately render outside the provider — the global
 * 404 brings its own header, and a currency selector on a page with no prices
 * means nothing. Price surfaces use `useCurrency`, which throws, because there
 * a missing provider is a wiring bug worth failing on.
 */
export function useOptionalCurrency(): CurrencyContextValue | null {
  return React.useContext(CurrencyContext)
}

/** Formats one canonical base-currency amount. The interface every surface uses. */
export function useDisplayPrice(): CurrencyContextValue["price"] {
  return useCurrency().price
}
