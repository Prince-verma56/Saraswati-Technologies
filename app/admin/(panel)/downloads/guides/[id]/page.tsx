import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { inArray } from "drizzle-orm"
import { GuideEditor } from "@/components/admin/downloads/guide-editor"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { documentFilePath, documentToInput, getInstallationDocument } from "@/lib/server/services/installation-document-service"
import { listDownloadCategories, listPackageOptions } from "@/lib/server/services/software-package-service"

export const instant = false

export const metadata: Metadata = { title: "Edit installation guide" }

export default async function EditGuidePage({ params }: PageProps<"/admin/downloads/guides/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "download_documents.view")) return <AccessDenied what="installation guides" />

  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const found = await getInstallationDocument(id)
  if (!found) notFound()
  const { row, packageIds } = found

  // One query for both names, because they are usually the same person.
  const actorIds = [row.updatedById, row.securityReviewedById].filter((value): value is string => Boolean(value))
  const [categories, packages, actors] = await Promise.all([
    listDownloadCategories("document"),
    listPackageOptions(),
    actorIds.length ? getDb().select({ id: adminUsers.id, name: adminUsers.name }).from(adminUsers).where(inArray(adminUsers.id, actorIds)) : [],
  ])
  const nameOf = (actorId: string | null) => (actorId ? actors.find((actor) => actor.id === actorId)?.name ?? null : null)

  const hasUnpublishedChanges = row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt)

  return (
    <>
      <PageHeader
        title={row.title}
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Installation guides", href: "/admin/downloads/guides" },
          { label: row.title },
        ]}
        meta={
          <>
            <StatusBadge status={row.status} />
            {row.securityReviewedAt ? (
              <Badge tone="green" dot={false}>
                Reviewed for confidential details
              </Badge>
            ) : (
              <Badge tone="red" dot={false}>
                Not yet reviewed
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
      <GuideEditor
        key={row.updatedAt.toISOString()}
        initial={documentToInput(row, packageIds)}
        meta={{
          id,
          status: row.status,
          publishedSlug: row.publishedSlug,
          publishedAt: row.publishedAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: nameOf(row.updatedById),
          hasUnpublishedChanges,
          file:
            row.source === "upload" && row.storageKey
              ? {
                  fileName: row.fileName,
                  sizeBytes: row.fileSizeBytes,
                  pageCount: row.pageCount,
                  version: row.fileVersion,
                  path: documentFilePath(row),
                }
              : null,
          reviewedAt: row.securityReviewedAt?.toISOString() ?? null,
          reviewedByName: nameOf(row.securityReviewedById),
        }}
        categories={categories}
        packages={packages}
        permissions={{
          edit: can(admin, "download_documents.edit"),
          publish: can(admin, "download_documents.publish"),
          delete: can(admin, "download_documents.delete"),
        }}
      />
    </>
  )
}
