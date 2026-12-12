import type { Metadata } from "next"
import { PackageEditor } from "@/components/admin/downloads/package-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listDownloadCategories } from "@/lib/server/services/software-package-service"

export const instant = false

export const metadata: Metadata = { title: "New software package" }

export default async function NewSoftwarePackagePage() {
  const admin = await requireAdminPage()
  if (!can(admin, "downloads.create")) return <AccessDenied what="software package creation" />
  const categories = await listDownloadCategories("software")

  return (
    <>
      <PageHeader
        title="New software package"
        description="Creates a private draft. Nothing appears on the public download centre until it is published."
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Software packages", href: "/admin/downloads" },
          { label: "New" },
        ]}
      />
      <PackageEditor
        initial={{
          name: "",
          slug: "",
          summary: "",
          description: "",
          platform: "windows",
          categoryId: null,
          version: "",
          fileFormat: "",
          fileName: "",
          fileSizeBytes: 0,
          releaseDate: null,
          fileUpdatedAt: null,
          systemRequirements: [],
          releaseNotes: "",
          installationNotes: "",
          driveFileId: "",
          driveFolderId: "",
          iconImageId: null,
          visibility: "public",
          publishFrom: null,
        }}
        meta={{
          id: null,
          status: "draft",
          publishedSlug: null,
          publishedAt: null,
          updatedAt: null,
          updatedByName: null,
          hasUnpublishedChanges: false,
        }}
        categories={categories}
        media={{}}
        revisions={[]}
        releases={[]}
        permissions={{
          edit: can(admin, "downloads.edit"),
          publish: can(admin, "downloads.publish"),
          delete: false,
          uploadMedia: can(admin, "media.create"),
        }}
      />
    </>
  )
}
