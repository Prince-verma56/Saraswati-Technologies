"use server"

import type { SeoWarning } from "@/lib/admin/validation/seo"
import { seoInputSchema } from "@/lib/admin/validation/seo"
import { adminAction } from "@/lib/server/auth/guards"
import { saveSeo } from "@/lib/server/services/seo-service"

export async function saveSeoAction(input: unknown) {
  return adminAction<typeof seoInputSchema, { warnings: SeoWarning[]; duplicateTitle: boolean }>(
    { permission: "seo.edit", schema: seoInputSchema, input },
    async ({ admin, data }) => {
      const result = await saveSeo(admin, data)
      return {
        ok: true,
        message: result.duplicateTitle ? "Saved. Note: another page already uses this meta title." : "SEO settings saved and live.",
        data: result,
      }
    }
  )
}
