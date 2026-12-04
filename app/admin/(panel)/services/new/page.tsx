import type { Metadata } from "next"
import { ServiceEditor } from "@/components/admin/services/service-editor"
import { DEFAULT_SERVICE_PRICING_INPUT } from "@/lib/admin/validation/pricing"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "New service" }

export default async function NewServicePage() {
  const admin = await requireAdminPage()
  if (!can(admin, "services.create")) return <AccessDenied what="service creation" />
  return (
    <>
      <PageHeader
        title="New service"
        description="Creates a private draft. Publish it when the content is complete."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Services", href: "/admin/services" }, { label: "New" }]}
      />
      <ServiceEditor
        initial={{ title: "", slug: "", category: "", shortDescription: "", fullDescription: "", coverImageId: null, gallery: [], keyFeatures: [], technicalScope: [], layout: "split", pricing: DEFAULT_SERVICE_PRICING_INPUT }}
        meta={{ id: null, status: "draft", publishedSlug: null, publishedAt: null, updatedAt: null, updatedByName: null, hasUnpublishedChanges: false }}
        media={{}}
        revisions={[]}
        seo={null}
        permissions={{ edit: can(admin, "services.edit"), publish: can(admin, "services.publish"), delete: false, seo: can(admin, "seo.edit"), uploadMedia: can(admin, "media.create") }}
      />
    </>
  )
}
