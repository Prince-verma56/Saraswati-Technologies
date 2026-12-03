"use server"

import { z } from "zod"
import { companySettingsSchema, systemSettingsSchema } from "@/lib/admin/validation/settings"
import { adminAction } from "@/lib/server/auth/guards"
import { updateCompanySettings, updateSystemSettings } from "@/lib/server/services/settings-service"

const companySchema = z.object({ data: companySettingsSchema, version: z.number().int().min(0) })

export async function updateCompanySettingsAction(input: unknown) {
  return adminAction({ permission: "contact_settings.edit", schema: companySchema, input }, async ({ admin, data }) => {
    await updateCompanySettings(admin, data.data, data.version)
    return { ok: true, message: "Saved. The website footer, contact page and calls to action now use these details." }
  })
}

const systemSchema = z.object({ data: systemSettingsSchema, version: z.number().int().min(0) })

export async function updateSystemSettingsAction(input: unknown) {
  return adminAction({ permission: "system_settings.edit", schema: systemSchema, input }, async ({ admin, data }) => {
    await updateSystemSettings(admin, data.data, data.version)
    return { ok: true, message: "System settings saved." }
  })
}
