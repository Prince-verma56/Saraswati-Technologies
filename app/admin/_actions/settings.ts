"use server"

import { z } from "zod"
import { businessIdentitySchema } from "@/lib/admin/validation/business-identity"
import { companySettingsSchema, systemSettingsSchema } from "@/lib/admin/validation/settings"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import { readBusinessIdentity, updateBusinessIdentity, updateCompanySettings, updateSystemSettings } from "@/lib/server/services/settings-service"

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

const businessSchema = z.object({ data: businessIdentitySchema, version: z.number().int().min(0) })

/**
 * Registration identifiers. `business_identity.edit` covers the numbers; the
 * separate `business_identity.manage` check covers the two decisions that put
 * something on the public site — the verification state and the visibility
 * switches — so an administrator can be allowed to correct a typo without
 * being able to publish.
 */
export async function updateBusinessIdentityAction(input: unknown) {
  return adminAction({ permission: "business_identity.edit", schema: businessSchema, input }, async ({ admin, data }) => {
    const current = await readBusinessIdentity()
    const changesPublication =
      current.verificationStatus !== data.data.verificationStatus ||
      current.gstinPublic !== data.data.gstinPublic ||
      current.udyamPublic !== data.data.udyamPublic
    if (changesPublication) assertCan(admin, "business_identity.manage")

    await updateBusinessIdentity(admin, data.data, data.version)
    const published = data.data.verificationStatus === "verified_internally" && (data.data.gstinPublic || data.data.udyamPublic)
    return {
      ok: true,
      message: published
        ? "Saved. The approved identifiers now appear in the footer, on About and on the contact page."
        : "Saved. Nothing is shown publicly until the record is verified internally and a visibility switch is on.",
    }
  })
}
