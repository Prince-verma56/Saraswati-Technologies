"use server"

import { z } from "zod"
import { caseStudyInputSchema, idSchema, reorderSchema, restoreRevisionSchema } from "@/lib/admin/validation/editorial"
import { adminAction, assertCan } from "@/lib/server/auth/guards"
import {
  createCaseStudy,
  deleteCaseStudy,
  publishCaseStudy,
  reorderCaseStudies,
  restoreCaseStudyRevision,
  unpublishCaseStudy,
  updateCaseStudy,
} from "@/lib/server/services/case-study-service"

const saveSchema = z.object({ id: z.uuid(), data: caseStudyInputSchema, expectedUpdatedAt: z.string().optional() })

export async function createCaseStudyAction(input: unknown) {
  return adminAction<typeof caseStudyInputSchema, { id: string }>({ permission: "case_studies.create", schema: caseStudyInputSchema, input }, async ({ admin, data }) => {
    const id = await createCaseStudy(admin, data)
    return { ok: true, message: "Draft created.", data: { id } }
  })
}

export async function updateCaseStudyAction(input: unknown) {
  return adminAction({ permission: "case_studies.edit", schema: saveSchema, input }, async ({ admin, data }) => {
    await updateCaseStudy(admin, data.id, data.data, data.expectedUpdatedAt)
    return { ok: true, message: "Draft saved." }
  })
}

export async function publishCaseStudyAction(input: unknown) {
  const schema = z.object({ id: z.uuid(), data: caseStudyInputSchema.optional(), expectedUpdatedAt: z.string().optional() })
  return adminAction({ permission: "case_studies.publish", schema, input }, async ({ admin, data }) => {
    if (data.data) {
      assertCan(admin, "case_studies.edit")
      await updateCaseStudy(admin, data.id, data.data, data.expectedUpdatedAt)
    }
    await publishCaseStudy(admin, data.id)
    return { ok: true, message: "Published — the case study is live." }
  })
}

export async function unpublishCaseStudyAction(input: unknown) {
  return adminAction({ permission: "case_studies.publish", schema: idSchema, input }, async ({ admin, data }) => {
    await unpublishCaseStudy(admin, data.id)
    return { ok: true, message: "Unpublished." }
  })
}

export async function deleteCaseStudyAction(input: unknown) {
  return adminAction({ permission: "case_studies.delete", schema: idSchema, input }, async ({ admin, data }) => {
    await deleteCaseStudy(admin, data.id)
    return { ok: true, message: "Case study deleted." }
  })
}

export async function reorderCaseStudiesAction(input: unknown) {
  return adminAction({ permission: "case_studies.publish", schema: reorderSchema, input }, async ({ admin, data }) => {
    await reorderCaseStudies(admin, data.ids)
    return { ok: true, message: "Order saved." }
  })
}

export async function restoreCaseStudyRevisionAction(input: unknown) {
  return adminAction({ permission: "case_studies.edit", schema: restoreRevisionSchema, input }, async ({ admin, data }) => {
    await restoreCaseStudyRevision(admin, data.id, data.revisionId)
    return { ok: true, message: "Revision restored into the draft." }
  })
}
