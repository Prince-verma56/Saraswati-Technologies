"use server"

import { currencySettingsSchema, saveCurrencySchema, saveRateSchema, unpublishRateSchema } from "@/lib/admin/validation/currency"
import { adminAction } from "@/lib/server/auth/guards"
import { saveCurrency, saveExchangeRate, unpublishExchangeRate, updateCurrencySettings } from "@/lib/server/services/currency-service"

/**
 * Saving a rate and publishing it are the same call with a flag, but they are
 * different permissions: `currencies.edit` records a figure, `currencies.publish`
 * is what puts it in front of visitors.
 */
export async function saveRateAction(input: unknown) {
  return adminAction(
    { permission: typeof input === "object" && input !== null && (input as { publish?: boolean }).publish ? "currencies.publish" : "currencies.edit", schema: saveRateSchema, input },
    async ({ admin, data }) => {
      await saveExchangeRate(admin, data)
      return {
        ok: true,
        message: data.publish
          ? `Published. Prices now convert to ${data.targetCode} on the public site.`
          : `Saved as a draft. ${data.targetCode} stays unavailable to visitors until it is published.`,
      }
    }
  )
}

export async function unpublishRateAction(input: unknown) {
  return adminAction({ permission: "currencies.publish", schema: unpublishRateSchema, input }, async ({ admin, data }) => {
    await unpublishExchangeRate(admin, data.targetCode)
    return { ok: true, message: `Withdrawn. Visitors who had chosen ${data.targetCode} fall back to the base currency.` }
  })
}

export async function saveCurrencyAction(input: unknown) {
  return adminAction({ permission: "currencies.edit", schema: saveCurrencySchema, input }, async ({ admin, data }) => {
    await saveCurrency(admin, data)
    return { ok: true, message: `${data.code} saved.` }
  })
}

export async function saveCurrencySettingsAction(input: unknown) {
  return adminAction({ permission: "currencies.edit", schema: currencySettingsSchema, input }, async ({ admin, data }) => {
    await updateCurrencySettings(admin, data)
    return { ok: true, message: "Currency settings saved." }
  })
}
