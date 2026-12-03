import { mediaUploadFieldsSchema } from "@/lib/admin/validation/media"
import { authorizeRequest } from "@/lib/server/auth/guards"
import { ActionError } from "@/lib/server/errors"
import { replaceMediaFile, uploadMedia } from "@/lib/server/services/media-service"
import { UUID_PATTERN } from "@/lib/cms/fields"

/**
 * Multipart upload endpoint (route handler instead of a Server Action so the
 * framework's 1 MB action body limit does not apply). Same-origin, session and
 * permission checks run before the body is read; the file is then validated
 * by signature, decoded and re-encoded in the media service.
 */
export async function POST(request: Request) {
  const replaceId = new URL(request.url).searchParams.get("replace")
  const auth = await authorizeRequest(request, replaceId ? "media.edit" : "media.create")
  if (auth.response) return auth.response

  const length = Number(request.headers.get("content-length") ?? 0)
  if (length > 12 * 1024 * 1024) return Response.json({ error: "The upload is too large." }, { status: 413 })

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ error: "Invalid upload." }, { status: 400 })
  }
  const file = form.get("file")
  if (!(file instanceof File)) return Response.json({ error: "Choose a file to upload." }, { status: 400 })

  try {
    if (replaceId) {
      if (!UUID_PATTERN.test(replaceId)) return Response.json({ error: "Invalid media id." }, { status: 400 })
      const asset = await replaceMediaFile(auth.admin, replaceId, file)
      return Response.json({ asset })
    }
    const fields = mediaUploadFieldsSchema.parse({
      altText: form.get("altText") ?? "",
      category: form.get("category") || undefined,
      displayName: form.get("displayName") || undefined,
    })
    const asset = await uploadMedia(auth.admin, file, fields)
    return Response.json({ asset }, { status: 201 })
  } catch (error) {
    if (error instanceof ActionError) {
      const status = error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : error.code === "conflict" ? 409 : 422
      return Response.json({ error: error.message }, { status })
    }
    console.error("[media] upload failed", error)
    return Response.json({ error: "The upload failed. Please try again." }, { status: 500 })
  }
}
