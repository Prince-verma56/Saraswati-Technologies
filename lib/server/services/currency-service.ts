import "server-only"
import { and, asc, desc, eq } from "drizzle-orm"
import { isRateStale } from "@/lib/currency/conversion"
import type { CurrencyCatalogue, CurrencyConfig, CurrencySettings, ExchangeRate } from "@/lib/currency/types"
import { recordAudit } from "../audit"
import { CACHE_TAGS } from "../cache"
import { getDb, type Executor } from "../db/client"
import { currencies, currencyRateHistory, currencyRates, currencySettings } from "../db/schema"
import { ActionError } from "../errors"
import { invalidatePublicContent } from "../public-cache"
import type { AdminContext } from "../auth/guards"

type CurrencyRow = typeof currencies.$inferSelect
type RateRow = typeof currencyRates.$inferSelect

/**
 * The currency tables are the single source of truth for what the public site
 * may display and at what rate. Nothing here reads the older
 * `site_settings.commerce` document.
 */

function toConfig(row: CurrencyRow): CurrencyConfig {
  return {
    code: row.code,
    name: row.name,
    symbol: row.symbol,
    locale: row.locale,
    decimalDigits: row.decimalDigits,
    minorUnitDigits: row.minorUnitDigits,
    isEnabled: row.isEnabled,
    displayOrder: row.displayOrder,
  }
}

function toRate(row: RateRow, validityHours = 720): ExchangeRate {
  return {
    baseCode: row.baseCode,
    targetCode: row.targetCode,
    rate: row.rate,
    effectiveAt: row.effectiveAt.toISOString(),
    provenance: row.provenance === "external_unverified" ? "external_unverified" : "owner",
    notes: row.notes,
    // Decided here, where reading the clock is safe.
    isStale: isRateStale({ effectiveAt: row.effectiveAt.toISOString() }, validityHours),
  }
}

async function readSettings(executor: Executor = getDb()): Promise<CurrencySettings> {
  const [row] = await executor.select().from(currencySettings).where(eq(currencySettings.id, true))
  return {
    baseCode: row?.baseCode ?? "INR",
    defaultDisplayCode: row?.defaultDisplayCode ?? "INR",
    rateValidityHours: row?.rateValidityHours ?? 720,
    staleRatePolicy: row?.staleRatePolicy === "hide" ? "hide" : "show_with_notice",
  }
}

/**
 * What the public site is allowed to use.
 *
 * Only **published** rates are included. A rate imported from an outside
 * reference sits as a draft until a Super Admin publishes it, so an unverified
 * figure can never reach a visitor — the dropdown says conversion is
 * unavailable instead.
 */
export async function readPublicCurrencyCatalogue(): Promise<CurrencyCatalogue> {
  const db = getDb()
  const [settings, currencyRows, rateRows] = await Promise.all([
    readSettings(db),
    db.select().from(currencies).where(eq(currencies.isEnabled, true)).orderBy(asc(currencies.displayOrder)),
    db.select().from(currencyRates).where(eq(currencyRates.status, "published")),
  ])

  const rates: Record<string, ExchangeRate> = {}
  for (const row of rateRows) {
    if (row.baseCode === settings.baseCode) rates[row.targetCode] = toRate(row, settings.rateValidityHours)
  }
  return { settings, currencies: currencyRows.map(toConfig), rates }
}

/** Everything, including disabled currencies and draft rates, for the admin. */
export interface AdminCurrencyRow {
  currency: CurrencyConfig
  rate: (ExchangeRate & { status: "draft" | "published"; updatedAt: string }) | null
  isBase: boolean
}

export async function listCurrenciesForAdmin(): Promise<{ settings: CurrencySettings; rows: AdminCurrencyRow[] }> {
  const db = getDb()
  const [settings, currencyRows, rateRows] = await Promise.all([
    readSettings(db),
    db.select().from(currencies).orderBy(asc(currencies.displayOrder)),
    db.select().from(currencyRates),
  ])
  const byTarget = new Map(rateRows.map((row) => [row.targetCode, row]))

  return {
    settings,
    rows: currencyRows.map((row) => {
      const rate = byTarget.get(row.code)
      return {
        currency: toConfig(row),
        isBase: row.code === settings.baseCode,
        rate: rate
          ? { ...toRate(rate, settings.rateValidityHours), status: rate.status === "published" ? "published" : "draft", updatedAt: rate.updatedAt.toISOString() }
          : null,
      }
    }),
  }
}

export async function readRateHistory(limit = 50) {
  const rows = await getDb().select().from(currencyRateHistory).orderBy(desc(currencyRateHistory.changedAt)).limit(limit)
  return rows.map((row) => ({
    id: row.id,
    targetCode: row.targetCode,
    previousRate: row.previousRate,
    newRate: row.newRate,
    effectiveAt: row.effectiveAt.toISOString(),
    provenance: row.provenance,
    notes: row.notes,
    changedByEmail: row.changedByEmail,
    changedAt: row.changedAt.toISOString(),
  }))
}

/** Public reads are cached; any change here clears them. */
async function invalidateCurrency() {
  await invalidatePublicContent([CACHE_TAGS.currency, CACHE_TAGS.settings])
}

export interface SaveRateInput {
  targetCode: string
  rate: string
  effectiveAt: string
  notes: string
  /** Publishing is what makes a rate eligible for public conversion. */
  publish: boolean
}

/**
 * Records a rate and, optionally, publishes it.
 *
 * Publishing is deliberately an explicit act: it is the moment a figure becomes
 * something visitors are shown. Both sides of every change go to the
 * append-only history and to the audit trail, and a rate the business itself
 * enters is marked as such, replacing any `external_unverified` provenance.
 */
export async function saveExchangeRate(admin: AdminContext, input: SaveRateInput): Promise<void> {
  const settings = await readSettings()
  if (input.targetCode === settings.baseCode) {
    throw new ActionError("invalid", "The base currency does not have an exchange rate against itself.")
  }

  await getDb().transaction(async (tx) => {
    const [currency] = await tx.select().from(currencies).where(eq(currencies.code, input.targetCode))
    if (!currency) throw new ActionError("not_found", "That currency does not exist.")

    const [existing] = await tx
      .select()
      .from(currencyRates)
      .where(and(eq(currencyRates.baseCode, settings.baseCode), eq(currencyRates.targetCode, input.targetCode)))
      .for("update")

    const changedValue = !existing || existing.rate !== input.rate
    // A figure the business types in is its own; it is no longer an unverified import.
    const provenance = changedValue ? "owner" : existing.provenance
    const effectiveAt = new Date(input.effectiveAt)
    const status = input.publish ? "published" : "draft"

    if (existing) {
      await tx
        .update(currencyRates)
        .set({
          rate: input.rate,
          effectiveAt,
          status,
          provenance,
          notes: input.notes,
          updatedById: admin.user.id,
          publishedById: input.publish ? admin.user.id : existing.publishedById,
          updatedAt: new Date(),
        })
        .where(eq(currencyRates.id, existing.id))
    } else {
      await tx.insert(currencyRates).values({
        baseCode: settings.baseCode,
        targetCode: input.targetCode,
        rate: input.rate,
        effectiveAt,
        status,
        provenance,
        notes: input.notes,
        updatedById: admin.user.id,
        publishedById: input.publish ? admin.user.id : null,
      })
    }

    if (changedValue || !existing) {
      await tx.insert(currencyRateHistory).values({
        targetCode: input.targetCode,
        baseCode: settings.baseCode,
        previousRate: existing?.rate ?? null,
        newRate: input.rate,
        effectiveAt,
        provenance,
        notes: input.notes,
        changedById: admin.user.id,
        changedByEmail: admin.user.email,
      })
    }

    await recordAudit(tx, {
      actor: admin.actor,
      action: input.publish ? "currency.rate_published" : "currency.rate_saved",
      entityType: "currency_rate",
      entityId: input.targetCode,
      summary: `${input.publish ? "Published" : "Saved"} 1 ${settings.baseCode} = ${input.rate} ${input.targetCode}${existing ? ` (was ${existing.rate})` : ""}`,
      metadata: { targetCode: input.targetCode, previous: existing?.rate ?? null, next: input.rate, status, provenance },
    })
  })

  await invalidateCurrency()
}

/** Withdraws a rate from public display without losing its value or history. */
export async function unpublishExchangeRate(admin: AdminContext, targetCode: string): Promise<void> {
  const settings = await readSettings()
  await getDb().transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(currencyRates)
      .where(and(eq(currencyRates.baseCode, settings.baseCode), eq(currencyRates.targetCode, targetCode)))
      .for("update")
    if (!existing) throw new ActionError("not_found", "There is no rate for that currency.")

    await tx.update(currencyRates).set({ status: "draft", updatedById: admin.user.id, updatedAt: new Date() }).where(eq(currencyRates.id, existing.id))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "currency.rate_unpublished",
      entityType: "currency_rate",
      entityId: targetCode,
      summary: `Withdrew the ${targetCode} rate from public display. Prices fall back to ${settings.baseCode}.`,
      metadata: { targetCode, rate: existing.rate },
    })
  })
  await invalidateCurrency()
}

export interface SaveCurrencyInput {
  code: string
  name: string
  symbol: string
  locale: string
  decimalDigits: number
  isEnabled: boolean
  displayOrder: number
}

export async function saveCurrency(admin: AdminContext, input: SaveCurrencyInput): Promise<void> {
  const settings = await readSettings()
  if (input.code === settings.baseCode && !input.isEnabled) {
    throw new ActionError("invalid", "The base currency cannot be disabled.")
  }

  await getDb().transaction(async (tx) => {
    const [existing] = await tx.select().from(currencies).where(eq(currencies.code, input.code))
    if (existing) {
      await tx
        .update(currencies)
        .set({ name: input.name, symbol: input.symbol, locale: input.locale, decimalDigits: input.decimalDigits, isEnabled: input.isEnabled, displayOrder: input.displayOrder, updatedAt: new Date() })
        .where(eq(currencies.code, input.code))
    } else {
      await tx.insert(currencies).values({ ...input, minorUnitDigits: 2 })
    }
    await recordAudit(tx, {
      actor: admin.actor,
      action: existing ? "currency.updated" : "currency.created",
      entityType: "currency",
      entityId: input.code,
      summary: `${existing ? "Updated" : "Added"} ${input.code} — ${input.isEnabled ? "enabled" : "disabled"}, ${input.decimalDigits} decimal(s)`,
      metadata: { code: input.code, isEnabled: input.isEnabled, decimalDigits: input.decimalDigits },
    })
  })
  await invalidateCurrency()
}

export async function updateCurrencySettings(
  admin: AdminContext,
  input: { defaultDisplayCode: string; rateValidityHours: number; staleRatePolicy: "show_with_notice" | "hide" }
): Promise<void> {
  const before = await readSettings()
  await getDb().transaction(async (tx) => {
    // The base currency is intentionally not settable here: changing it would
    // reinterpret every stored price.
    await tx
      .update(currencySettings)
      .set({ ...input, updatedById: admin.user.id, updatedAt: new Date() })
      .where(eq(currencySettings.id, true))
    await recordAudit(tx, {
      actor: admin.actor,
      action: "currency.settings_updated",
      entityType: "currency_settings",
      entityId: "default",
      summary: `Currency settings: default ${input.defaultDisplayCode}, rates valid ${input.rateValidityHours} h, stale policy ${input.staleRatePolicy}`,
      metadata: { previous: before, next: input },
    })
  })
  await invalidateCurrency()
}
