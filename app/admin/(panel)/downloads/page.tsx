import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { HardDriveDownload, Plus } from "lucide-react"
import { reorderSoftwarePackagesAction } from "@/app/admin/_actions/downloads"
import { ReorderDialog } from "@/components/admin/editorial/reorder-dialog"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { MediaThumb } from "@/components/admin/ui/media-picker"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative, parsePaging } from "@/lib/admin/format"
import { DOWNLOAD_PLATFORMS, PLATFORM_LABELS, VISIBILITY_LABELS, formatFileSize } from "@/lib/downloads/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { listSoftwarePackages } from "@/lib/server/services/software-package-service"

export const instant = false

export const metadata: Metadata = { title: "Software packages" }

export default async function AdminDownloadsPage({ searchParams }: PageProps<"/admin/downloads">) {
  const admin = await requireAdminPage()
  if (!can(admin, "downloads.view")) return <AccessDenied what="software packages" />

  const params = await searchParams
  const { page, pageSize, q, status, sort } = parsePaging(params)
  const platform = typeof params.platform === "string" ? params.platform : undefined

  const [{ items, total }, all] = await Promise.all([
    listSoftwarePackages({ q, status, sort, platform, page, pageSize }),
    can(admin, "downloads.publish") ? listSoftwarePackages({ page: 1, pageSize: 500 }) : null,
  ])
  const icons = await getMediaSummaries(items.map((item) => item.iconImageId ?? ""))
  const now = new Date()
  const filtered = Boolean(q || status || platform)

  return (
    <>
      <PageHeader
        title="Software packages"
        description="Downloadable builds offered on /downloads. Each one points at an individual file on Google Drive — the installers are never stored in this application."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Software & Downloads" }]}
        actions={
          <>
            {all && (
              <ReorderDialog
                items={all.items.map((item) => ({ id: item.id, title: item.name, status: item.status }))}
                label="software packages"
                save={reorderSoftwarePackagesAction}
              />
            )}
            {can(admin, "downloads.create") && (
              <Button className="rounded-lg" render={<Link href="/admin/downloads/new" />}>
                <Plus className="size-4" /> New package
              </Button>
            )}
          </>
        }
      />

      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search package or filename"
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
                  name: "platform",
                  label: "System",
                  options: DOWNLOAD_PLATFORMS.map((value) => ({ value, label: PLATFORM_LABELS[value] })),
                },
                {
                  name: "sort",
                  label: "Sort",
                  allLabel: "Display order",
                  options: [
                    { value: "name", label: "Name A–Z" },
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
              icon={<HardDriveDownload className="size-5" />}
              title={filtered ? "No packages match these filters" : "No software packages yet"}
              description={
                filtered
                  ? "Try a different search or clear the filters."
                  : "Add a package with its Google Drive file link, verified size and format. The public download centre shows only what is published."
              }
              action={
                can(admin, "downloads.create") && !filtered ? (
                  <Button className="rounded-lg" render={<Link href="/admin/downloads/new" />}>
                    <Plus className="size-4" /> New package
                  </Button>
                ) : null
              }
            />
          ) : null
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/downloads" params={params} />}
        mobile={items.map((item) => (
          <MobileRow
            key={item.id}
            href={`/admin/downloads/${item.id}`}
            title={item.name}
            subtitle={`${PLATFORM_LABELS[item.platform]}${item.fileFormat ? ` · ${item.fileFormat}` : ""}`}
            meta={`Updated ${formatRelative(item.updatedAt, now)}`}
            badge={<StatusBadge status={item.status} />}
          />
        ))}
      >
        <thead>
          <tr>
            <Th className="w-20">Icon</Th>
            <Th>Package</Th>
            <Th>System</Th>
            <Th>File</Th>
            <Th>Access</Th>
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
                <MediaThumb media={item.iconImageId ? icons.get(item.iconImageId) ?? null : null} className="h-11 w-11" />
              </Td>
              <Td>
                <Link href={`/admin/downloads/${item.id}`} className="font-semibold text-ink hover:text-primary">
                  {item.name}
                </Link>
                {item.categoryLabel && <p className="text-[12px] text-muted-foreground">{item.categoryLabel}</p>}
              </Td>
              <Td>{PLATFORM_LABELS[item.platform]}</Td>
              <Td>
                <span className="text-[12.5px]">
                  {item.fileFormat || "—"}
                  {item.fileSizeBytes > 0 && <span className="text-muted-foreground"> · {formatFileSize(item.fileSizeBytes)}</span>}
                </span>
                {item.version && <p className="text-[11.5px] text-muted-foreground">Version {item.version}</p>}
              </Td>
              <Td>
                <Badge tone={item.visibility === "public" ? "green" : item.visibility === "customers" ? "blue" : "neutral"} dot={false}>
                  {VISIBILITY_LABELS[item.visibility]}
                </Badge>
              </Td>
              <Td>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={item.status} />
                  {item.scheduledFor && (
                    <Badge tone="violet" dot={false}>
                      Scheduled
                    </Badge>
                  )}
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
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/downloads/${item.id}`} />}>
                  {can(admin, "downloads.edit") ? "Edit" : "Open"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
