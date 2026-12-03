import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"
import { ServiceEditor } from "@/components/admin/services/service-editor"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { seoValuesFromRecord } from "@/lib/admin/seo-values"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { getAppUrl } from "@/lib/server/env"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { listRevisions } from "@/lib/server/services/revisions"
import { getSeoRecord } from "@/lib/server/services/seo-service"
import { getService, serviceToInput } from "@/lib/server/services/service-catalog"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit service" }

export default async function EditServicePage({ params }: PageProps<"/admin/services/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "services.view")) return <AccessDenied what="services" />
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const row = await getService(id)
  if (!row) notFound()

  const initial = serviceToInput(row)
  const [media, revisions, seoRecord, updatedBy] = await Promise.all([
    getMediaSummaries([row.coverImageId ?? "", ...row.gallery.map((item) => item.mediaId)]),
    listRevisions("service", id),
    can(admin, "seo.view") ? getSeoRecord("service", id) : null,
    row.updatedById ? getDb().select({ name: adminUsers.name }).from(adminUsers).where(eq(adminUsers.id, row.updatedById)) : [],
  ])
  const ogImage = seoRecord?.ogImageId ? (await getMediaSummaries([seoRecord.ogImageId])).get(seoRecord.ogImageId) ?? null : null
  const hasUnpublishedChanges = row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt)

  return (
    <>
      <PageHeader
        title={row.title}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Services", href: "/admin/services" }, { label: row.title }]}
        meta={
          <>
            <StatusBadge status={row.status} />
            {hasUnpublishedChanges && <Badge tone="amber" dot={false}>Draft differs from live</Badge>}
            <span className="font-mono text-xs text-muted-foreground">/services/{row.publishedSlug ?? row.slug}</span>
          </>
        }
      />
      <ServiceEditor
        key={row.updatedAt.toISOString()}
        initial={initial}
        meta={{
          id,
          status: row.status,
          publishedSlug: row.publishedSlug,
          publishedAt: row.publishedAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: updatedBy[0]?.name ?? null,
          hasUnpublishedChanges,
        }}
        media={Object.fromEntries(media)}
        revisions={revisions}
        seo={can(admin, "seo.view") ? { values: seoValuesFromRecord(seoRecord), ogImage, siteOrigin: getAppUrl() } : null}
        permissions={{
          edit: can(admin, "services.edit"),
          publish: can(admin, "services.publish"),
          delete: can(admin, "services.delete"),
          seo: can(admin, "seo.edit"),
          uploadMedia: can(admin, "media.create"),
        }}
      />
    </>
  )
}
