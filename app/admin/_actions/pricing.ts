"use server"

import { z } from "zod"
import { commerceSettingsSchema } from "@/lib/admin/validation/commerce"
import { pricingSlugSchema, productPricingInputSchema } from "@/lib/admin/validation/pricing"
import { adminAction } from "@/lib/server/auth/guards"
import { updateCommerceSettings } from "@/lib/server/services/settings-service"
import { applyDefaultTaxRate, resetProductPricing, saveProductPricing } from "@/lib/server/services/product-pricing-service"

export async function saveProductPricingAction(input: unknown) {
  return adminAction({ permission: "pricing.edit", schema: productPricingInputSchema, input }, async ({ admin, data }) => {
    await saveProductPricing(admin, data)
    return { ok: true, message: "Price saved — the public site is updated." }
  })
}

export async function resetProductPricingAction(input: unknown) {
  return adminAction({ permission: "pricing.edit", schema: pricingSlugSchema, input }, async ({ admin, data }) => {
    await resetProductPricing(admin, data.slug)
    return { ok: true, message: "Restored the verified figure from the company's own listing." }
  })
}

const commerceSchema = z.object({ data: commerceSettingsSchema, version: z.number().int().min(0) })

/**
 * Tax defaults and display currencies. Guarded by `pricing.edit` rather than
 * the company-settings permission, because these change what every price on
 * the public site renders.
 */
export async function updateCommerceSettingsAction(input: unknown) {
  return adminAction({ permission: "pricing.edit", schema: commerceSchema, input }, async ({ admin, data }) => {
    await updateCommerceSettings(admin, data.data, data.version)
    return { ok: true, message: "Saved. Tax settings apply to any product without a rate of its own." }
  })
}

/** Applies the default tax rate to every product that has none of its own. */
export async function applyDefaultTaxRateAction(input: unknown) {
  const schema = z.object({ ratePercent: z.number().int().min(0).max(100), inclusive: z.boolean() })
  return adminAction<typeof schema, { updated: number }>({ permission: "pricing.edit", schema, input }, async ({ admin, data }) => {
    const updated = await applyDefaultTaxRate(admin, data.ratePercent, data.inclusive)
    return {
      ok: true,
      message: updated === 0 ? "Every priced product already carries a rate." : `Applied to ${updated} product${updated === 1 ? "" : "s"}.`,
      data: { updated },
    }
  })
}
