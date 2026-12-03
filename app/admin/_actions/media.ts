"use server"

import { z } from "zod"
import { MEDIA_CATEGORIES, mediaMetadataSchema, type MediaSummary } from "@/lib/admin/validation/media"
import { adminAction } from "@/lib/server/auth/guards"
import { deleteMedia, listMedia, updateMediaMetadata } from "@/lib/server/services/media-service"

const searchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.enum(MEDIA_CATEGORIES).optional(),
  page: z.number().int().min(1).max(1000).default(1),
})

/** Used by the media picker inside editors. */
export async function searchMediaAction(input: z.input<typeof searchSchema>) {
  return adminAction<typeof searchSchema, { items: MediaSummary[]; total: number }>({ permission: "media.view", schema: searchSchema, input }, async ({ data }) => {
    const result = await listMedia({ q: data.q, category: data.category, page: data.page, pageSize: 24, sort: "newest" })
    return { ok: true, data: result }
  })
}

export async function updateMediaAction(input: unknown) {
  return adminAction({ permission: "media.edit", schema: mediaMetadataSchema, input }, async ({ admin, data }) => {
    await updateMediaMetadata(admin, data)
    return { ok: true, message: "Media details saved." }
  })
}

export async function deleteMediaAction(input: unknown) {
  return adminAction({ permission: "media.delete", schema: z.object({ id: z.uuid() }), input }, async ({ admin, data }) => {
    await deleteMedia(admin, data.id)
    return { ok: true, message: "Image deleted." }
  })
}
