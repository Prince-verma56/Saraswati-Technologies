import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus, Trophy } from "lucide-react"
import { reorderCaseStudiesAction } from "@/app/admin/_actions/case-studies"
import { ReorderDialog } from "@/components/admin/editorial/reorder-dialog"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { MediaThumb } from "@/components/admin/ui/media-picker"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative, parsePaging } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listCaseStudies } from "@/lib/server/services/case-study-service"
import { getMediaSummaries } from "@/lib/server/services/media-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Case studies" }

export default async function CaseStudiesPage({ searchParams }: PageProps<"/admin/case-studies">) {
  const admin = await requireAdminPage()
  if (!can(admin, "case_studies.view")) return <AccessDenied what="case studies" />
  const params = await searchParams
  const { page, pageSize, q, status, sort } = parsePaging(params)
  const [{ items, total }, all] = await Promise.all([
    listCaseStudies({ q, status, sort, page, pageSize }),
    can(admin, "case_studies.publish") ? listCaseStudies({ page: 1, pageSize: 500 }) : null,
  ])
  const covers = await getMediaSummaries(items.map((item) => item.coverImageId ?? ""))
  const now = new Date()
  const filtered = Boolean(q || status)

  return (
    <>
      <PageHeader
        title="Case studies"
        description="Client stories with brief, challenge, scope, solution and verified outcomes. Clients are named only with recorded approval."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Case studies" }]}
        actions={
          <>
            {all && <ReorderDialog items={all.items.map((item) => ({ id: item.id, title: item.title, status: item.status }))} label="case studies" save={reorderCaseStudiesAction} />}
            {can(admin, "case_studies.create") && (
              <Button className="rounded-lg" render={<Link href="/admin/case-studies/new" />}>
                <Plus className="size-4" /> New case study
              </Button>
            )}
          </>
        }
      />
      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search title, industry or client"
              filters={[
                { name: "status", label: "Status", options: [{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }] },
                { name: "sort", label: "Sort", allLabel: "Display order", options: [{ value: "title", label: "Title A–Z" }, { value: "updated", label: "Recently updated" }] },
              ]}
            />
          </Suspense>
        }
        empty={
          items.length === 0 ? (
            <EmptyState
              icon={<Trophy className="size-5" />}
              title={filtered ? "No case studies match these filters" : "No case studies yet"}
              description={filtered ? "Try a different search or clear the filters." : "The public case studies page stays offline until the first case study is published."}
            />
          ) : null
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/case-studies" params={params} />}
        mobile={items.map((item) => (
          <MobileRow key={item.id} href={`/admin/case-studies/${item.id}`} title={item.title} subtitle={item.industry || "No industry"} meta={`Updated ${formatRelative(item.updatedAt, now)}`} badge={<StatusBadge status={item.status} />} />
        ))}
      >
        <thead>
          <tr>
            <Th className="w-24">Cover</Th>
            <Th>Case study</Th>
            <Th>Industry</Th>
            <Th>Status</Th>
            <Th>Last updated</Th>
            <Th align="right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <Tr key={item.id}>
              <Td>
                <MediaThumb media={item.coverImageId ? covers.get(item.coverImageId) ?? null : null} className="h-12 w-[4.5rem]" />
              </Td>
              <Td>
                <Link href={`/admin/case-studies/${item.id}`} className="font-semibold text-ink hover:text-primary">
                  {item.title}
                </Link>
                {item.clientName && <p className="text-[12px] text-muted-foreground">{item.clientName}</p>}
              </Td>
              <Td>{item.industry || <span className="text-muted-foreground">—</span>}</Td>
              <Td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={item.status} />
                  {item.hasUnpublishedChanges && (
                    <Badge tone="amber" dot={false}>
                      Unpublished edits
                    </Badge>
                  )}
                </div>
              </Td>
              <Td>
                <span title={formatDateTime(item.updatedAt)}>{formatRelative(item.updatedAt, now)}</span>
                {item.updatedByName && <p className="text-[11.5px] text-muted-foreground">{item.updatedByName}</p>}
              </Td>
              <Td align="right">
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/case-studies/${item.id}`} />}>
                  {can(admin, "case_studies.edit") ? "Edit" : "Open"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
