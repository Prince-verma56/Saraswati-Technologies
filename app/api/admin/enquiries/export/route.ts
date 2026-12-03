import { enquiryFiltersSchema } from "@/lib/admin/validation/enquiry"
import { authorizeRequest } from "@/lib/server/auth/guards"
import { ActionError } from "@/lib/server/errors"
import { requestMetaFromHeaders } from "@/lib/server/request-context"
import { exportEnquiriesCsv } from "@/lib/server/services/enquiry-service"

/**
 * CSV export of the currently filtered enquiries. Requires an authenticated
 * session with `enquiries.export`, a same-origin request, and is audited.
 * The response is never cached.
 */
export async function GET(request: Request) {
  const auth = await authorizeRequest(request, "enquiries.export")
  if (auth.response) return auth.response

  const params = Object.fromEntries(new URL(request.url).searchParams)
  const filters = enquiryFiltersSchema.parse(params)
  try {
    const { csv } = await exportEnquiriesCsv(auth.admin, filters, requestMetaFromHeaders(request.headers))
    const stamp = new Date().toISOString().slice(0, 10)
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="saraswati-enquiries-${stamp}.csv"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    if (error instanceof ActionError) return Response.json({ error: error.message }, { status: 422 })
    console.error("[enquiries] export failed", error)
    return Response.json({ error: "Export failed." }, { status: 500 })
  }
}
