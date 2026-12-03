import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"
import { CareersDisabled } from "@/components/admin/careers/careers-disabled"
import { JobEditor } from "@/components/admin/careers/job-editor"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { todayIso } from "@/lib/server/services/editorial-shared"
import { getJob, jobToInput } from "@/lib/server/services/job-service"
import { readSystemSettings } from "@/lib/server/services/settings-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit job listing" }

export default async function EditJobPage({ params }: PageProps<"/admin/careers/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "careers.view")) return <AccessDenied what="careers" />
  if (!(await readSystemSettings()).careersEnabled) return <CareersDisabled canEnable={can(admin, "system_settings.edit")} />
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const row = await getJob(id)
  if (!row) notFound()
  const updatedBy = row.updatedById ? await getDb().select({ name: adminUsers.name }).from(adminUsers).where(eq(adminUsers.id, row.updatedById)) : []
  const today = todayIso()
  const hasUnpublishedChanges = row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt)
  return (
    <>
      <PageHeader
        title={row.title}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Careers", href: "/admin/careers" }, { label: row.title }]}
        meta={
          <>
            <StatusBadge status={row.status} />
            {row.deadline && row.deadline < today && row.status === "published" && <Badge tone="red">Deadline passed — hidden publicly</Badge>}
          </>
        }
      />
      <JobEditor
        key={row.updatedAt.toISOString()}
        today={today}
        initial={jobToInput(row)}
        meta={{
          id,
          status: row.status,
          publishedSlug: row.publishedSlug,
          publishedAt: row.publishedAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: updatedBy[0]?.name ?? null,
          hasUnpublishedChanges,
        }}
        permissions={{ edit: can(admin, "careers.edit"), publish: can(admin, "careers.publish"), delete: can(admin, "careers.delete") }}
      />
    </>
  )
}
