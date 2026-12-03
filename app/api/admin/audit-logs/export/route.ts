import { authorizeRequest } from "@/lib/server/auth/guards"
import { requestMetaFromHeaders } from "@/lib/server/request-context"
import { AUDIT_AREAS, exportAuditCsv } from "@/lib/server/services/audit-service"

const DATE = /^\d{4}-\d{2}-\d{2}$/

export async function GET(request: Request) {
  const auth = await authorizeRequest(request, "audit_logs.export")
  if (auth.response) return auth.response
  const params = new URL(request.url).searchParams
  const area = params.get("area") ?? undefined
  const from = params.get("from") ?? undefined
  const to = params.get("to") ?? undefined
  const { csv } = await exportAuditCsv(
    auth.admin,
    {
      q: params.get("q")?.slice(0, 120) || undefined,
      area: area && (AUDIT_AREAS as readonly string[]).includes(area) ? area : undefined,
      from: from && DATE.test(from) ? from : undefined,
      to: to && DATE.test(to) ? to : undefined,
    },
    requestMetaFromHeaders(request.headers)
  )
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="saraswati-audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
