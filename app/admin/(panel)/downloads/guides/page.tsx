import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { BookOpenCheck, Plus } from "lucide-react"
import { reorderInstallationDocumentsAction } from "@/app/admin/_actions/downloads"
import { ReorderDialog } from "@/components/admin/editorial/reorder-dialog"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative, parsePaging } from "@/lib/admin/format"
import { VISIBILITY_LABELS, formatFileSize } from "@/lib/downloads/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listInstallationDocuments } from "@/lib/server/services/installation-document-service"

export const instant = false

export const metadata: Metadata = { title: "Installation guides" }

export default async function AdminGuidesPage({ searchParams }: PageProps<"/admin/downloads/guides">) {
  const admin = await requireAdminPage()
  if (!can(admin, "download_documents.view")) return <AccessDenied what="installation guides" />

  const params = await searchParams
  const { page, pageSize, q, status, sort } = parsePaging(params)
  const [{ items, total }, all] = await Promise.all([
    listInstallationDocuments({ q, status, sort, page, pageSize }),
    can(admin, "download_documents.publish") ? listInstallationDocuments({ page: 1, pageSize: 500 }) : null,
  ])
  const now = new Date()
  const filtered = Boolean(q || status)

  return (
    <>
      <PageHeader
        title="Installation guides"
        description="PDF documentation shown on the download centre. A guide cannot leave the admin panel until somebody confirms it carries no customer connection details."
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Software & Downloads", href: "/admin/downloads" },
          { label: "Installation guides" },
        ]}
        actions={
          <>
            {all && (
              <ReorderDialog
                items={all.items.map((item) => ({ id: item.id, title: item.title, status: item.status }))}
                label="guides"
                save={reorderInstallationDocumentsAction}
              />
            )}
            {can(admin, "download_documents.create") && (
              <Button className="rounded-lg" render={<Link href="/admin/downloads/guides/new" />}>
                <Plus className="size-4" /> New guide
              </Button>
            )}
          </>
        }
      />

      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search guide or filename"
              filters={[
                {
                  name: "status",
                  label: "Status",
                  options: [
                    { value: "published", label: "Published" },
                    { value: "draft", label: "Draft" },
                    { value: "archived", label: "Archived" },
                  ],
                },
                {
                  name: "sort",
                  label: "Sort",
                  allLabel: "Display order",
                  options: [
                    { value: "title", label: "Title A–Z" },
                    { value: "updated", label: "Recently updated" },
                  ],
                },
              ]}
            />
          </Suspense>
        }
        empty={
          items.length === 0 ? (
            <EmptyState
              icon={<BookOpenCheck className="size-5" />}
              title={filtered ? "No guides match these filters" : "No installation guides yet"}
              description={
                filtered
                  ? "Try a different search or clear the filters."
                  : "Create a guide, upload its PDF, confirm it holds no customer-specific access details, then publish it."
              }
              action={
                can(admin, "download_documents.create") && !filtered ? (
                  <Button className="rounded-lg" render={<Link href="/admin/downloads/guides/new" />}>
                    <Plus className="size-4" /> New guide
                  </Button>
                ) : null
              }
            />
          ) : null
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/downloads/guides" params={params} />}
        mobile={items.map((item) => (
          <MobileRow
            key={item.id}
            href={`/admin/downloads/guides/${item.id}`}
            title={item.title}
            subtitle={item.awaitingFile ? "Awaiting the PDF" : item.fileName || "Google Drive"}
            meta={`Updated ${formatRelative(item.updatedAt, now)}`}
            badge={<StatusBadge status={item.status} />}
          />
        ))}
      >
        <thead>
          <tr>
            <Th>Guide</Th>
            <Th>Document</Th>
            <Th>Access</Th>
            <Th>Reviewed</Th>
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
                <Link href={`/admin/downloads/guides/${item.id}`} className="font-semibold text-ink hover:text-primary">
                  {item.title}
                </Link>
                {item.categoryLabel && <p className="text-[12px] text-muted-foreground">{item.categoryLabel}</p>}
              </Td>
              <Td>
                {item.awaitingFile ? (
                  <Badge tone="amber" dot={false}>
                    Awaiting the file
                  </Badge>
                ) : (
                  <span className="text-[12.5px]">
                    {item.source === "drive" ? "Google Drive" : item.fileName || "Uploaded PDF"}
                    {item.pageCount ? <span className="text-muted-foreground"> · {item.pageCount} pages</span> : null}
                    {item.fileSizeBytes > 0 && <span className="text-muted-foreground"> · {formatFileSize(item.fileSizeBytes)}</span>}
                  </span>
                )}
              </Td>
              <Td>
                <Badge tone={item.visibility === "public" ? "green" : item.visibility === "customers" ? "blue" : "neutral"} dot={false}>
                  {VISIBILITY_LABELS[item.visibility]}
                </Badge>
              </Td>
              <Td>
                {/* The one column worth scanning down: an unreviewed guide
                    cannot be published outside the panel at all. */}
                {item.securityReviewed ? (
                  <Badge tone="green" dot={false}>
                    Confirmed
                  </Badge>
                ) : (
                  <Badge tone="red" dot={false}>
                    Not reviewed
                  </Badge>
                )}
              </Td>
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
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/downloads/guides/${item.id}`} />}>
                  {can(admin, "download_documents.edit") ? "Edit" : "Open"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
