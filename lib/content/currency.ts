import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import type { CurrencyCatalogue } from "@/lib/currency/types"
import { CACHE_TAGS, CACHE_TTL } from "@/lib/server/cache"
import { nextTag } from "@/lib/server/public-cache"
import { readPublicCurrencyCatalogue } from "@/lib/server/services/currency-service"
import { CMS_CACHE_LIFE, readWithFallback } from "./read"

/**
 * Currencies and published rates for the public site.
 *
 * PostgreSQL is the source of truth; Redis and the Next.js data cache sit in
 * front and are both expired the moment an administrator publishes a rate.
 * Without a database the site falls back to rupees alone — never to an invented
 * rate.
 */
const RUPEES_ONLY: CurrencyCatalogue = {
  settings: { baseCode: "INR", defaultDisplayCode: "INR", rateValidityHours: 720, staleRatePolicy: "show_with_notice" },
  currencies: [
    { code: "INR", name: "Indian Rupee", symbol: "₹", locale: "en-IN", decimalDigits: 0, minorUnitDigits: 2, isEnabled: true, displayOrder: 0 },
  ],
  rates: {},
}

export async function getCurrencyCatalogue(): Promise<CurrencyCatalogue> {
  "use cache"
  cacheTag(nextTag(CACHE_TAGS.currency))
  cacheLife(CMS_CACHE_LIFE)
  return readWithFallback(
    "currency catalogue",
    { key: "currency:catalogue", ttlSeconds: CACHE_TTL.settings, tags: [CACHE_TAGS.currency], preview: false },
    readPublicCurrencyCatalogue,
    () => RUPEES_ONLY
  )
}
