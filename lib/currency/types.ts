/** Currency domain types. Client-safe: no database or Node imports. */

export interface CurrencyConfig {
  /** ISO 4217. A currency's identity is its code, never its symbol. */
  code: string
  name: string
  symbol: string
  /** BCP 47 tag used for formatting. */
  locale: string
  /** Decimals shown to a reader. Display only. */
  decimalDigits: number
  /** Minor units per major unit: 2 for paise/cents/pence, 0 for yen. */
  minorUnitDigits: number
  isEnabled: boolean
  displayOrder: number
}

/**
 * An exact amount. `minor` is integer minor units — paise, cents, pence — held
 * as a bigint so no money calculation ever touches floating point.
 */
export interface Money {
  minor: bigint
  code: string
}

/** How many units of `targetCode` one unit of `baseCode` buys. */
export interface ExchangeRate {
  baseCode: string
  targetCode: string
  /** Decimal string exactly as stored, e.g. "0.0107550011". Never a float. */
  rate: string
  effectiveAt: string
  /** `owner` was set by the business; `external_unverified` awaits sign-off. */
  provenance: "owner" | "external_unverified"
  notes: string
  /**
   * Whether the rate is past its validity window. Decided on the server, where
   * the clock is read — a component must not read the clock while rendering,
   * because a prerender has no meaningful "now".
   */
  isStale: boolean
}

export interface CurrencySettings {
  baseCode: string
  defaultDisplayCode: string
  /** How long a rate counts as recent. Manual rates need a generous window. */
  rateValidityHours: number
  staleRatePolicy: "show_with_notice" | "hide"
}

/** Everything the public site needs to render a price in any currency. */
export interface CurrencyCatalogue {
  settings: CurrencySettings
  currencies: CurrencyConfig[]
  /** Published rates, keyed by target code. The base needs no rate. */
  rates: Record<string, ExchangeRate>
}

/** Why a conversion could not be produced. Never silently falls back. */
export type ConversionFailure = "no-rate" | "rate-stale" | "unknown-currency"
