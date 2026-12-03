import type { Metadata } from "next"
import { CaseStudyEditor } from "@/components/admin/case-studies/case-study-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "New case study" }

export default async function NewCaseStudyPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "case_studies.create")) return <AccessDenied what="case study creation" />
  return (
    <>
      <PageHeader
        title="New case study"
        description="Creates a private draft. Only publish verified, approved information."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Case studies", href: "/admin/case-studies" }, { label: "New" }]}
      />
      <CaseStudyEditor
        initial={{ title: "", slug: "", clientName: "", clientDisplayApproved: false, industry: "", brief: "", challenge: "", scopeOfWork: "", solution: "", outcome: "", coverImageId: null, gallery: [], supportingLinks: [] }}
        meta={{ id: null, status: "draft", publishedSlug: null, publishedAt: null, updatedAt: null, updatedByName: null, hasUnpublishedChanges: false }}
        media={{}}
        revisions={[]}
        seo={null}
        permissions={{ edit: can(admin, "case_studies.edit"), publish: can(admin, "case_studies.publish"), delete: false, seo: can(admin, "seo.edit"), uploadMedia: can(admin, "media.create") }}
      />
    </>
  )
}
