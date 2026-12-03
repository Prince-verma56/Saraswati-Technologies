"use server"

import { z } from "zod"
import { idSchema, reorderSchema, restoreRevisionSchema, serviceInputSchema } from "@/lib/admin/validation/editorial"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import {
  createService,
  deleteService,
  publishService,
  reorderServices,
  restoreServiceRevision,
  unpublishService,
  updateService,
} from "@/lib/server/services/service-catalog"

const saveSchema = z.object({ id: z.uuid(), data: serviceInputSchema, expectedUpdatedAt: z.string().optional() })

export async function createServiceAction(input: unknown) {
  return adminAction<typeof serviceInputSchema, { id: string }>({ permission: "services.create", schema: serviceInputSchema, input }, async ({ admin, data }) => {
    const id = await createService(admin, data)
    return { ok: true, message: "Draft created.", data: { id } }
  })
}

export async function updateServiceAction(input: unknown) {
  return adminAction({ permission: "services.edit", schema: saveSchema, input }, async ({ admin, data }) => {
    await updateService(admin, data.id, data.data, data.expectedUpdatedAt)
    return { ok: true, message: "Draft saved." }
  })
}

/** Saves the current form (when provided) and publishes it in one step. */
export async function publishServiceAction(input: unknown) {
  const schema = z.object({ id: z.uuid(), data: serviceInputSchema.optional(), expectedUpdatedAt: z.string().optional() })
  return adminAction<typeof schema, { slugChangedFrom: string | null }>({ permission: "services.publish", schema, input }, async ({ admin, data }) => {
    if (data.data) {
      assertCan(admin, "services.edit")
      await updateService(admin, data.id, data.data, data.expectedUpdatedAt)
    }
    const result = await publishService(admin, data.id)
    return {
      ok: true,
      message: result.slugChangedFrom ? `Published. /services/${result.slugChangedFrom} now redirects to the new address.` : "Published — the public page is updated.",
      data: result,
    }
  })
}

export async function unpublishServiceAction(input: unknown) {
  return adminAction({ permission: "services.publish", schema: idSchema, input }, async ({ admin, data }) => {
    await unpublishService(admin, data.id)
    return { ok: true, message: "Unpublished. The service is no longer on the public site." }
  })
}

export async function deleteServiceAction(input: unknown) {
  return adminAction({ permission: "services.delete", schema: idSchema, input }, async ({ admin, data }) => {
    await deleteService(admin, data.id)
    return { ok: true, message: "Service deleted." }
  })
}

export async function reorderServicesAction(input: unknown) {
  return adminAction({ permission: "services.publish", schema: reorderSchema, input }, async ({ admin, data }) => {
    await reorderServices(admin, data.ids)
    return { ok: true, message: "Order saved." }
  })
}

export async function restoreServiceRevisionAction(input: unknown) {
  return adminAction({ permission: "services.edit", schema: restoreRevisionSchema, input }, async ({ admin, data }) => {
    await restoreServiceRevision(admin, data.id, data.revisionId)
    return { ok: true, message: "Revision restored into the draft. Review it, then publish." }
  })
}
