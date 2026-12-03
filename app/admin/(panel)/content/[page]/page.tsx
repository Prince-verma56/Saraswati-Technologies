import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageEditor } from "@/components/admin/content/page-editor"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { collectImageRefs } from "@/lib/cms/fields"
import { getPageDefinition } from "@/lib/cms/registry"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { getPageForEdit } from "@/lib/server/services/page-service"
import { listRevisions } from "@/lib/server/services/revisions"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit page" }

export default async function EditPageContent({ params }: PageProps<"/admin/content/[page]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "content.view")) return <AccessDenied what="page content" />
  const { page: pageKey } = await params
  const definition = getPageDefinition(pageKey)
  if (!definition) notFound()
  const [data, revisions] = await Promise.all([getPageForEdit(pageKey), listRevisions("page", pageKey)])
  if (!data) {
    return (
      <>
        <PageHeader title={definition.title} breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Page content", href: "/admin/content" }, { label: definition.title }]} />
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">This page has not been initialised in the database yet. Run <code className="font-mono">npm run db:seed</code> on the server.</p>
      </>
    )
  }

  const imageIds = data.sections.flatMap((section) => {
    const sectionDefinition = definition.sections.find((item) => item.key === section.key)
    return sectionDefinition ? collectImageRefs(sectionDefinition.fields, section.data).map((ref) => ref.value) : []
  })
  const media = await getMediaSummaries(imageIds)

  return (
    <>
      <PageHeader
        title={definition.title}
        description={definition.description}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Page content", href: "/admin/content" }, { label: definition.title }]}
        meta={<span className="font-mono text-xs text-muted-foreground">{definition.route}</span>}
      />
      <PageEditor
        pageKey={pageKey}
        page={{ status: data.page.status, route: definition.route, publishedAt: data.page.publishedAt, hasUnpublishedChanges: data.page.hasUnpublishedChanges, liveWithoutPublish: definition.liveWithoutPublish }}
        sections={data.sections.map((section) => ({ key: section.key, data: section.data, visible: section.visible, version: section.version, updatedAt: section.updatedAt, updatedByName: section.updatedByName }))}
        media={Object.fromEntries(media)}
        revisions={revisions}
        permissions={{ edit: can(admin, "content.edit"), publish: can(admin, "content.publish"), uploadMedia: can(admin, "media.create") }}
      />
    </>
  )
}
