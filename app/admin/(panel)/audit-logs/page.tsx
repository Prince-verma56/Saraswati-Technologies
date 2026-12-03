import type { Metadata } from "next"
import { Suspense } from "react"
import { Download, ScrollText } from "lucide-react"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, Badge, EmptyState, PageHeader } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, parsePaging } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { AUDIT_AREAS, listAuditLogs } from "@/lib/server/services/audit-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Audit logs" }

const AREA_LABELS: Record<(typeof AUDIT_AREAS)[number], string> = {
  auth: "Sign-in & sessions",
  admin: "Administrators",
  role: "Roles & permissions",
  content: "Page content",
  service: "Services",
  case_study: "Case studies",
  job: "Careers",
  enquiry: "Enquiries",
  media: "Media",
  seo: "SEO",
  settings: "Settings",
}

function toneFor(action: string) {
  if (/failed|rate_limited|suspended|deleted|revoked/.test(action)) return "red" as const
  if (/published|login$|setup_completed|reactivated|accepted/.test(action)) return "green" as const
  if (/permissions_changed|role_changed|exported|password/.test(action)) return "amber" as const
  return "neutral" as const
}

export default async function AuditLogsPage({ searchParams }: PageProps<"/admin/audit-logs">) {
  const admin = await requireAdminPage()
  if (!can(admin, "audit_logs.view")) return <AccessDenied what="the audit log" />
  const params = await searchParams
  const { page, pageSize, q, one } = parsePaging(params, 50)
  const area = one("area")
  const filters = { q, area: area && (AUDIT_AREAS as readonly string[]).includes(area) ? area : undefined, from: one("from"), to: one("to") }
  const { items, total } = await listAuditLogs(filters, page, pageSize)
  const exportQuery = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString()

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Append-only history of sensitive actions. Records cannot be edited or deleted — the database itself rejects changes."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Audit logs" }]}
        actions={
          can(admin, "audit_logs.export") ? (
            <Button variant="outline" className="rounded-lg" render={<a href={`/api/admin/audit-logs/export${exportQuery ? `?${exportQuery}` : ""}`} download />}>
              <Download className="size-4" /> Export CSV
            </Button>
          ) : undefined
        }
      />
      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search summary, action or actor e-mail"
              dateRange
              filters={[{ name: "area", label: "Area", allLabel: "All areas", options: AUDIT_AREAS.map((value) => ({ value, label: AREA_LABELS[value] })) }]}
            />
          </Suspense>
        }
        empty={items.length === 0 ? <EmptyState icon={<ScrollText className="size-5" />} title="No matching records" description="Adjust the filters or date range." /> : null}
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/audit-logs" params={params} />}
        mobile={items.map((item) => (
          <MobileRow key={item.id} title={item.summary} subtitle={item.actorEmail ?? "System / anonymous"} meta={`${item.action} · ${formatDateTime(item.occurredAt)}`} />
        ))}
      >
        <thead>
          <tr>
            <Th className="w-44">Time</Th>
            <Th>Event</Th>
            <Th>Actor</Th>
            <Th>Source</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <Tr key={item.id}>
              <Td className="whitespace-nowrap text-[12.5px] text-muted-foreground">{formatDateTime(item.occurredAt)}</Td>
              <Td>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={toneFor(item.action)} dot={false} className="font-mono text-[10.5px]">
                    {item.action}
                  </Badge>
                </div>
                <p className="mt-1 text-[13px] text-ink">{item.summary}</p>
                {Object.keys(item.metadata).length > 0 && (
                  <details className="mt-1 text-[12px]">
                    <summary className="cursor-pointer text-muted-foreground hover:text-ink">Details</summary>
                    <pre className="mt-1 max-w-xl overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#f6f8fc] p-2 font-mono text-[11px] text-[#38435f]">{JSON.stringify(item.metadata, null, 2)}</pre>
                  </details>
                )}
              </Td>
              <Td className="text-[12.5px]">{item.actorEmail ?? <span className="text-muted-foreground">System / anonymous</span>}</Td>
              <Td className="font-mono text-[11.5px] text-muted-foreground">{item.ipAddress ?? "—"}</Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
