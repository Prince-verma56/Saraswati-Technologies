"use server"

import { pricingSlugSchema, productPricingInputSchema } from "@/lib/admin/validation/pricing"
import { adminAction } from "@/lib/server/auth/guards"
import { resetProductPricing, saveProductPricing } from "@/lib/server/services/product-pricing-service"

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
