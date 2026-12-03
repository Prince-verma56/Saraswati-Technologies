import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Download, Inbox } from "lucide-react"
import { DataTable, listHref, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, EmptyState, InitialsAvatar, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative, parsePaging } from "@/lib/admin/format"
import { ENQUIRY_STATUS_LABELS, ENQUIRY_STATUSES, enquiryFiltersSchema } from "@/lib/admin/validation/enquiry"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listEnquiries } from "@/lib/server/services/enquiry-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Enquiries" }

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  const admin = await requireAdminPage()
  if (!can(admin, "enquiries.view")) return <AccessDenied what="enquiries" />
  const params = await searchParams
  const { page, pageSize, one } = parsePaging(params)
  const filters = enquiryFiltersSchema.parse({ q: one("q"), status: one("status"), from: one("from"), to: one("to"), sort: one("sort") })
  const { items, total, counts } = await listEnquiries(filters, page, pageSize)
  const now = new Date()
  const filtered = Boolean(filters.q || filters.status || filters.from || filters.to)
  const allCount = Object.values(counts).reduce((sum, value) => sum + (value ?? 0), 0)
  const exportQuery = new URLSearchParams(Object.entries({ q: filters.q, status: filters.status, from: filters.from, to: filters.to, sort: filters.sort }).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString()

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Submissions from the public contact form. Personal data — handle and share responsibly."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Enquiries" }]}
        actions={
          can(admin, "enquiries.export") ? (
            <Button variant="outline" className="rounded-lg" render={<a href={`/api/admin/enquiries/export${exportQuery ? `?${exportQuery}` : ""}`} download />} disabled={total === 0}>
              <Download className="size-4" /> Export CSV{filtered ? " (filtered)" : ""}
            </Button>
          ) : undefined
        }
      />

      <nav aria-label="Filter by status" className="mb-4 flex gap-1 overflow-x-auto">
        {[{ value: undefined, label: "All", count: allCount }, ...ENQUIRY_STATUSES.map((status) => ({ value: status, label: ENQUIRY_STATUS_LABELS[status], count: counts[status] ?? 0 }))].map((tab) => {
          const active = filters.status === tab.value
          return (
            <Link
              key={tab.label}
              href={listHref("/admin/enquiries", params, { status: tab.value ?? null, page: null })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                active ? "bg-white text-ink shadow-[0_1px_2px_rgba(17,26,58,0.08)] ring-1 ring-[#e3e8f2]" : "text-muted-foreground hover:bg-white/60 hover:text-ink"
              )}
            >
              {tab.label}
              <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-primary/10 text-primary" : "bg-[#e9edf4] text-[#5d6883]")}>{tab.count}</span>
            </Link>
          )
        })}
      </nav>

      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search name, e-mail, company, phone or ENQ number"
              dateRange
              filters={[{ name: "sort", label: "Sort", allLabel: "Newest first", options: [{ value: "oldest", label: "Oldest first" }, { value: "name", label: "Name A–Z" }] }]}
            />
          </Suspense>
        }
        empty={
          items.length === 0 ? (
            <EmptyState
              icon={<Inbox className="size-5" />}
              title={filtered ? "No enquiries match these filters" : "No enquiries yet"}
              description={filtered ? "Adjust the search or date range." : "Submissions from the website contact form will appear here."}
            />
          ) : null
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/enquiries" params={params} />}
        mobile={items.map((item) => (
          <MobileRow
            key={item.id}
            href={`/admin/enquiries/${item.id}`}
            title={item.fullName}
            subtitle={[item.company, item.interest].filter(Boolean).join(" · ") || item.email}
            meta={`${item.reference} · ${formatRelative(item.createdAt, now)}`}
            badge={<StatusBadge status={item.status} />}
          />
        ))}
      >
        <thead>
          <tr>
            <Th className="w-32">Reference</Th>
            <Th>Contact</Th>
            <Th>Company / interest</Th>
            <Th>Received</Th>
            <Th>Status</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <Tr key={item.id} className={item.status === "new" ? "bg-[#fbfdff] shadow-[inset_2px_0_0_var(--primary)]" : undefined}>
              <Td className="font-mono text-[12.5px]">
                <Link href={`/admin/enquiries/${item.id}`} className="font-semibold text-primary hover:underline">
                  {item.reference}
                </Link>
              </Td>
              <Td>
                <div className="flex items-center gap-3">
                  <InitialsAvatar name={item.fullName} className="size-8 text-[11px]" />
                  <div className="min-w-0">
                    <Link href={`/admin/enquiries/${item.id}`} className={cn("text-ink hover:text-primary", item.status === "new" ? "font-bold" : "font-semibold")}>
                      {item.fullName}
                    </Link>
                    <p className="truncate text-[12px] text-muted-foreground">{item.email}</p>
                  </div>
                </div>
              </Td>
              <Td>
                <p className="max-w-xs truncate">{item.company || <span className="text-muted-foreground">—</span>}</p>
                {item.interest && <p className="max-w-xs truncate text-[12px] text-muted-foreground">{item.interest}</p>}
              </Td>
              <Td>
                <span title={formatDateTime(item.createdAt)}>{formatRelative(item.createdAt, now)}</span>
                <p className="text-[11.5px] text-muted-foreground">{formatDateTime(item.createdAt)}</p>
              </Td>
              <Td>
                <StatusBadge status={item.status} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
