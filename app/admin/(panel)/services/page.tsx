import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Layers, Plus } from "lucide-react"
import { reorderServicesAction } from "@/app/admin/_actions/services"
import { ReorderDialog } from "@/components/admin/editorial/reorder-dialog"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { MediaThumb } from "@/components/admin/ui/media-picker"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative, parsePaging } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { listServices } from "@/lib/server/services/service-catalog"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Services" }

export default async function ServicesPage({ searchParams }: PageProps<"/admin/services">) {
  const admin = await requireAdminPage()
  if (!can(admin, "services.view")) return <AccessDenied what="services" />
  const params = await searchParams
  const { page, pageSize, q, status, sort } = parsePaging(params)
  const [{ items, total }, all] = await Promise.all([
    listServices({ q, status, sort, page, pageSize }),
    can(admin, "services.publish") ? listServices({ page: 1, pageSize: 500 }) : null,
  ])
  const covers = await getMediaSummaries(items.map((item) => item.coverImageId ?? ""))
  const now = new Date()
  const filtered = Boolean(q || status)

  return (
    <>
      <PageHeader
        title="Services"
        description="Service entries power the /services page chapters and each service's detail page. Drafts stay private until published."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Services" }]}
        actions={
          <>
            {all && <ReorderDialog items={all.items.map((item) => ({ id: item.id, title: item.title, status: item.status }))} label="services" save={reorderServicesAction} />}
            {can(admin, "services.create") && (
              <Button className="rounded-lg" render={<Link href="/admin/services/new" />}>
                <Plus className="size-4" /> New service
              </Button>
            )}
          </>
        }
      />

      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search title, slug or category"
              filters={[
                { name: "status", label: "Status", options: [{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }] },
                { name: "sort", label: "Sort", allLabel: "Display order", options: [{ value: "title", label: "Title A–Z" }, { value: "updated", label: "Recently updated" }] },
              ]}
            />
          </Suspense>
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/services" params={params} />}
        empty={
          items.length === 0 ? (
            <EmptyState
              icon={<Layers className="size-5" />}
              title={filtered ? "No services match these filters" : "No services yet"}
              description={filtered ? "Try a different search or clear the filters." : "Create the first service entry to show it on the public site."}
            />
          ) : null
        }
        mobile={
          items.map((item) => (
            <MobileRow
              key={item.id}
              href={`/admin/services/${item.id}`}
              title={item.title}
              subtitle={`/services/${item.slug}`}
              meta={`${item.category || "No category"} · updated ${formatRelative(item.updatedAt, now)}`}
              badge={<StatusBadge status={item.status} />}
            />
          ))
        }
      >
        <thead>
          <tr>
            <Th className="w-14">#</Th>
            <Th className="w-24">Cover</Th>
            <Th>Service</Th>
            <Th>Category</Th>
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
              <Td className="font-mono text-xs text-muted-foreground">{item.position + 1}</Td>
              <Td>
                <Link href={`/admin/services/${item.id}`} tabIndex={-1} aria-hidden="true">
                  <MediaThumb media={item.coverImageId ? covers.get(item.coverImageId) ?? null : null} className="h-12 w-[4.5rem]" />
                </Link>
              </Td>
              <Td>
                <Link href={`/admin/services/${item.id}`} className="font-semibold text-ink hover:text-primary">
                  {item.title}
                </Link>
                <p className="font-mono text-[11.5px] text-muted-foreground">/services/{item.slug}</p>
              </Td>
              <Td>{item.category || <span className="text-muted-foreground">—</span>}</Td>
              <Td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={item.status} />
                  {item.hasUnpublishedChanges && <Badge tone="amber" dot={false}>Unpublished edits</Badge>}
                </div>
              </Td>
              <Td>
                <span title={formatDateTime(item.updatedAt)}>{formatRelative(item.updatedAt, now)}</span>
                {item.updatedByName && <p className="text-[11.5px] text-muted-foreground">{item.updatedByName}</p>}
              </Td>
              <Td align="right">
                <div className="flex justify-end gap-1.5">
                  {item.status === "published" && (
                    <Button variant="ghost" size="sm" className="rounded-md" render={<a href={`/services/${item.slug}`} target="_blank" rel="noopener noreferrer" />}>
                      View
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/services/${item.id}`} />}>
                    {can(admin, "services.edit") ? "Edit" : "Open"}
                  </Button>
                </div>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
