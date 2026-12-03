import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { BriefcaseBusiness, Plus } from "lucide-react"
import { DataTable, MobileRow, Pagination, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { CareersDisabled } from "@/components/admin/careers/careers-disabled"
import { AccessDenied, Badge, EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDate, formatRelative, parsePaging } from "@/lib/admin/format"
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/admin/validation/editorial"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listJobs } from "@/lib/server/services/job-service"
import { readSystemSettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Careers" }

export default async function CareersPage({ searchParams }: PageProps<"/admin/careers">) {
  const admin = await requireAdminPage()
  if (!can(admin, "careers.view")) return <AccessDenied what="careers" />
  if (!(await readSystemSettings()).careersEnabled) return <CareersDisabled canEnable={can(admin, "system_settings.edit")} />
  const params = await searchParams
  const { page, pageSize, q, status, sort } = parsePaging(params)
  const { items, total } = await listJobs({ q, status, sort, page, pageSize })
  const now = new Date()
  const filtered = Boolean(q || status)

  return (
    <>
      <PageHeader
        title="Careers"
        description="Job listings. Closed, archived and past-deadline listings never appear as open positions."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Careers" }]}
        actions={
          can(admin, "careers.create") ? (
            <Button className="rounded-lg" render={<Link href="/admin/careers/new" />}>
              <Plus className="size-4" /> New job listing
            </Button>
          ) : undefined
        }
      />
      <DataTable
        toolbar={
          <Suspense>
            <ListToolbar
              searchPlaceholder="Search title, department or location"
              filters={[
                {
                  name: "status",
                  label: "Status",
                  options: [
                    { value: "published", label: "Published" },
                    { value: "draft", label: "Draft" },
                    { value: "closed", label: "Closed" },
                    { value: "archived", label: "Archived" },
                  ],
                },
                { name: "sort", label: "Sort", allLabel: "Recently updated", options: [{ value: "title", label: "Title A–Z" }, { value: "deadline", label: "Deadline" }] },
              ]}
            />
          </Suspense>
        }
        empty={
          items.length === 0 ? (
            <EmptyState
              icon={<BriefcaseBusiness className="size-5" />}
              title={filtered ? "No listings match these filters" : "No job listings yet"}
              description={filtered ? "Try a different search or clear the filters." : "The public careers page shows a “no open positions” message until a listing is published."}
            />
          ) : null
        }
        footer={<Pagination page={page} pageSize={pageSize} total={total} pathname="/admin/careers" params={params} />}
        mobile={items.map((item) => (
          <MobileRow
            key={item.id}
            href={`/admin/careers/${item.id}`}
            title={item.title}
            subtitle={[item.location, EMPLOYMENT_TYPE_LABELS[item.employmentType as keyof typeof EMPLOYMENT_TYPE_LABELS]].filter(Boolean).join(" · ")}
            meta={item.deadline ? `Deadline ${formatDate(item.deadline)}` : "No deadline"}
            badge={<StatusBadge status={item.status} />}
          />
        ))}
      >
        <thead>
          <tr>
            <Th>Position</Th>
            <Th>Location</Th>
            <Th>Deadline</Th>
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
                <Link href={`/admin/careers/${item.id}`} className="font-semibold text-ink hover:text-primary">
                  {item.title}
                </Link>
                <p className="text-[12px] text-muted-foreground">
                  {[item.department, EMPLOYMENT_TYPE_LABELS[item.employmentType as keyof typeof EMPLOYMENT_TYPE_LABELS]].filter(Boolean).join(" · ")}
                </p>
              </Td>
              <Td>{item.location || <span className="text-muted-foreground">—</span>}</Td>
              <Td>
                {item.deadline ? formatDate(item.deadline) : <span className="text-muted-foreground">None</span>}
                {item.expired && item.status === "published" && (
                  <Badge tone="red" dot={false} className="ml-2">
                    Expired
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
              <Td>{formatRelative(item.updatedAt, now)}</Td>
              <Td align="right">
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/careers/${item.id}`} />}>
                  {can(admin, "careers.edit") ? "Edit" : "Open"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
