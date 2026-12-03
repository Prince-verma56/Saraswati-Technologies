"use server"

import { z } from "zod"
import { enquiryNoteSchema, enquiryStatusSchema } from "@/lib/admin/validation/enquiry"
import { adminAction } from "@/lib/server/auth/guards"
import { addEnquiryNote, changeEnquiryStatus, deleteEnquiry } from "@/lib/server/services/enquiry-service"

export async function changeEnquiryStatusAction(input: unknown) {
  return adminAction({ permission: "enquiries.edit", schema: enquiryStatusSchema, input }, async ({ admin, data }) => {
    await changeEnquiryStatus(admin, data.id, data.status)
    return { ok: true, message: "Status updated." }
  })
}

export async function addEnquiryNoteAction(input: unknown) {
  return adminAction({ permission: "enquiries.edit", schema: enquiryNoteSchema, input }, async ({ admin, data }) => {
    await addEnquiryNote(admin, data.id, data.body)
    return { ok: true, message: "Note added." }
  })
}

export async function deleteEnquiryAction(input: unknown) {
  return adminAction({ permission: "enquiries.delete", schema: z.object({ id: z.uuid() }), input }, async ({ admin, data }) => {
    await deleteEnquiry(admin, data.id)
    return { ok: true, message: "Enquiry permanently deleted." }
  })
}
