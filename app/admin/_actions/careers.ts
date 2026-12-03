"use server"

import { z } from "zod"
import { idSchema, jobInputSchema } from "@/lib/admin/validation/editorial"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import { ActionError } from "@/lib/server/errors"
import { createJob, deleteJob, publishJob, transitionJob, updateJob } from "@/lib/server/services/job-service"
import { readSystemSettings } from "@/lib/server/services/settings-service"

async function assertCareersEnabled() {
  if (!(await readSystemSettings()).careersEnabled) {
    throw new ActionError("forbidden", "The Careers module is switched off in System Settings.")
  }
}

const saveSchema = z.object({ id: z.uuid(), data: jobInputSchema, expectedUpdatedAt: z.string().optional() })

export async function createJobAction(input: unknown) {
  return adminAction<typeof jobInputSchema, { id: string }>({ permission: "careers.create", schema: jobInputSchema, input }, async ({ admin, data }) => {
    await assertCareersEnabled()
    const id = await createJob(admin, data)
    return { ok: true, message: "Draft created.", data: { id } }
  })
}

export async function updateJobAction(input: unknown) {
  return adminAction({ permission: "careers.edit", schema: saveSchema, input }, async ({ admin, data }) => {
    await assertCareersEnabled()
    await updateJob(admin, data.id, data.data, data.expectedUpdatedAt)
    return { ok: true, message: "Draft saved." }
  })
}

export async function publishJobAction(input: unknown) {
  const schema = z.object({ id: z.uuid(), data: jobInputSchema.optional(), expectedUpdatedAt: z.string().optional() })
  return adminAction({ permission: "careers.publish", schema, input }, async ({ admin, data }) => {
    await assertCareersEnabled()
    if (data.data) {
      assertCan(admin, "careers.edit")
      await updateJob(admin, data.id, data.data, data.expectedUpdatedAt)
    }
    await publishJob(admin, data.id)
    return { ok: true, message: "Published — applications are open." }
  })
}

const transitionSchema = z.object({ id: z.uuid(), transition: z.enum(["close", "archive", "unpublish"]) })

export async function transitionJobAction(input: unknown) {
  return adminAction({ permission: "careers.publish", schema: transitionSchema, input }, async ({ admin, data }) => {
    await transitionJob(admin, data.id, data.transition)
    const messages = { close: "Applications closed.", archive: "Listing archived.", unpublish: "Listing unpublished." }
    return { ok: true, message: messages[data.transition] }
  })
}

export async function deleteJobAction(input: unknown) {
  return adminAction({ permission: "careers.delete", schema: idSchema, input }, async ({ admin, data }) => {
    await deleteJob(admin, data.id)
    return { ok: true, message: "Job listing deleted." }
  })
}
