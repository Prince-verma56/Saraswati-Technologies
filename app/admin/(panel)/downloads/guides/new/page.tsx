import type { Metadata } from "next"
import { GuideEditor } from "@/components/admin/downloads/guide-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listDownloadCategories, listPackageOptions } from "@/lib/server/services/software-package-service"

export const instant = false

export const metadata: Metadata = { title: "New installation guide" }

export default async function NewGuidePage() {
  const admin = await requireAdminPage()
  if (!can(admin, "download_documents.create")) return <AccessDenied what="guide creation" />
  const [categories, packages] = await Promise.all([listDownloadCategories("document"), listPackageOptions()])

  return (
    <>
      <PageHeader
        title="New installation guide"
        description="Creates a private draft. Save it first, then upload the PDF — the file is attached to the saved record."
        breadcrumbs={[
          { label: "Dashboard", href: "/admin" },
          { label: "Installation guides", href: "/admin/downloads/guides" },
          { label: "New" },
        ]}
      />
      <GuideEditor
        initial={{
          title: "",
          slug: "",
          description: "",
          categoryId: null,
          platforms: [],
          source: "upload",
          driveFileId: "",
          packageIds: [],
          pageCount: null,
          documentUpdatedAt: null,
          // Starts at the cautious end: a new guide is for customers until
          // somebody decides, with the document in front of them, otherwise.
          visibility: "customers",
          securityReviewed: false,
          securityReviewNote: "",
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
          file: null,
          reviewedAt: null,
          reviewedByName: null,
        }}
        categories={categories}
        packages={packages}
        permissions={{
          edit: can(admin, "download_documents.edit"),
          publish: can(admin, "download_documents.publish"),
          delete: false,
        }}
      />
    </>
  )
}
