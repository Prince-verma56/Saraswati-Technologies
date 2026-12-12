import { UUID_PATTERN } from "@/lib/cms/fields"
import { authorizeRequest } from "@/lib/server/auth/guards"
import { MAX_DOCUMENT_BYTES } from "@/lib/server/downloads/pdf-validation"
import { ActionError } from "@/lib/server/errors"
import { attachDocumentFile } from "@/lib/server/services/installation-document-service"

/**
 * Uploads or replaces the PDF behind an installation guide.
 *
 * A route handler rather than a Server Action, for the same reason the media
 * upload is one: the framework caps an action body at 1 MB, and a guide with
 * screenshots is comfortably past that. Session, permission and same-origin
 * are all checked before the body is read.
 *
 * The response carries the page count read from the real file and any active
 * constructs found in it, so the editor can show the administrator what they
 * are about to publish rather than asking them to take it on trust.
 */
export async function POST(request: Request) {
  const auth = await authorizeRequest(request, "download_documents.edit")
  if (auth.response) return auth.response

  const id = new URL(request.url).searchParams.get("id") ?? ""
  if (!UUID_PATTERN.test(id)) return Response.json({ error: "Invalid guide id." }, { status: 400 })

  const length = Number(request.headers.get("content-length") ?? 0)
  if (length > MAX_DOCUMENT_BYTES + 1024 * 1024) {
    return Response.json({ error: "The upload is too large." }, { status: 413 })
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ error: "Invalid upload." }, { status: 400 })
  }
  const file = form.get("file")
  if (!(file instanceof File)) return Response.json({ error: "Choose a PDF to upload." }, { status: 400 })

  try {
    const result = await attachDocumentFile(auth.admin, id, {
      buffer: Buffer.from(await file.arrayBuffer()),
      declaredType: file.type,
      fileName: file.name,
    })
    return Response.json({ ...result, fileName: file.name, sizeBytes: file.size }, { status: 201 })
  } catch (error) {
    if (error instanceof ActionError) {
      const status = error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 422
      return Response.json({ error: error.message }, { status })
    }
    console.error("[downloads] document upload failed", error)
    return Response.json({ error: "The upload failed. Please try again." }, { status: 500 })
  }
}
