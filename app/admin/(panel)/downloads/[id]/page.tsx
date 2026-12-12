import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"
import { PackageEditor } from "@/components/admin/downloads/package-editor"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { listRevisions } from "@/lib/server/services/revisions"
import {
  getSoftwarePackage,
  listDownloadCategories,
  listPackageReleases,
  packageToInput,
} from "@/lib/server/services/software-package-service"

export const instant = false

export const metadata: Metadata = { title: "Edit software package" }

export default async function EditSoftwarePackagePage({ params }: PageProps<"/admin/downloads/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "downloads.view")) return <AccessDenied what="software packages" />

  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const row = await getSoftwarePackage(id)
  if (!row) notFound()

  const [categories, media, revisions, releases, updatedBy] = await Promise.all([
    listDownloadCategories("software"),
    getMediaSummaries([row.iconImageId ?? ""]),
    listRevisions("software_package", id),
    listPackageReleases(id),
    row.updatedById ? getDb().select({ name: adminUsers.name }).from(adminUsers).where(eq(adminUsers.id, row.updatedById)) : [],
  ])

  const hasUnpublishedChanges = row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt)
  const scheduled = row.status === "published" && row.publishFrom && row.publishFrom > new Date()

  return (
    <>
      <PageHeader
        title={row.name}
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Software packages", href: "/admin/downloads" },
          { label: row.name },
        ]}
        meta={
          <>
            <StatusBadge status={row.status} />
            {scheduled && (
              <Badge tone="violet" dot={false}>
                Appears {row.publishFrom!.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </Badge>
            )}
            {hasUnpublishedChanges && (
              <Badge tone="amber" dot={false}>
                Draft differs from live
              </Badge>
            )}
          </>
        }
      />
      <PackageEditor
        key={row.updatedAt.toISOString()}
        initial={packageToInput(row)}
        meta={{
          id,
          status: row.status,
          publishedSlug: row.publishedSlug,
          publishedAt: row.publishedAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: updatedBy[0]?.name ?? null,
          hasUnpublishedChanges,
        }}
        categories={categories}
        media={Object.fromEntries(media)}
        revisions={revisions}
        releases={releases}
        permissions={{
          edit: can(admin, "downloads.edit"),
          publish: can(admin, "downloads.publish"),
          delete: can(admin, "downloads.delete"),
          uploadMedia: can(admin, "media.create"),
        }}
      />
    </>
  )
}
