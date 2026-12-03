"use server"

import { z } from "zod"
import { adminAction } from "@/lib/server/auth/guards"
import { discardPageDraft, publishPage, restorePageRevision, saveSectionDraft, saveSectionLayout, unpublishPage } from "@/lib/server/services/page-service"

const pageKey = z.string().min(1).max(80)

const sectionSchema = z.object({
  pageKey,
  sectionKey: z.string().min(1).max(80),
  data: z.record(z.string(), z.unknown()),
  visible: z.boolean(),
  version: z.number().int().min(1),
})

export async function saveSectionAction(input: unknown) {
  return adminAction<typeof sectionSchema, { version: number }>({ permission: "content.edit", schema: sectionSchema, input }, async ({ admin, data }) => {
    const result = await saveSectionDraft(admin, data)
    return { ok: true, message: "Section draft saved. Publish the page to make it live.", data: result }
  })
}

const layoutSchema = z.object({ pageKey, sections: z.array(z.object({ key: z.string().min(1).max(80), visible: z.boolean() })).max(40) })

export async function saveLayoutAction(input: unknown) {
  return adminAction({ permission: "content.edit", schema: layoutSchema, input }, async ({ admin, data }) => {
    await saveSectionLayout(admin, data)
    return { ok: true, message: "Section order and visibility saved to the draft." }
  })
}

const pageSchema = z.object({ pageKey })

export async function publishPageAction(input: unknown) {
  return adminAction<typeof pageSchema, { revision: number }>({ permission: "content.publish", schema: pageSchema, input }, async ({ admin, data }) => {
    const result = await publishPage(admin, data.pageKey)
    return { ok: true, message: `Published (revision ${result.revision}). The public page is updated.`, data: result }
  })
}

export async function unpublishPageAction(input: unknown) {
  return adminAction({ permission: "content.publish", schema: pageSchema, input }, async ({ admin, data }) => {
    await unpublishPage(admin, data.pageKey)
    return { ok: true, message: "Page unpublished." }
  })
}

export async function discardDraftAction(input: unknown) {
  return adminAction({ permission: "content.edit", schema: pageSchema, input }, async ({ admin, data }) => {
    await discardPageDraft(admin, data.pageKey)
    return { ok: true, message: "Draft changes discarded." }
  })
}

export async function restorePageRevisionAction(input: unknown) {
  return adminAction({ permission: "content.edit", schema: z.object({ pageKey, revisionId: z.uuid() }), input }, async ({ admin, data }) => {
    await restorePageRevision(admin, data.pageKey, data.revisionId)
    return { ok: true, message: "Revision restored into the draft. Review and publish when ready." }
  })
}
