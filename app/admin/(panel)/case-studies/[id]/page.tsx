import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"
import { CaseStudyEditor } from "@/components/admin/case-studies/case-study-editor"
import { AccessDenied, Badge, PageHeader, StatusBadge } from "@/components/admin/ui/primitives"
import { seoValuesFromRecord } from "@/lib/admin/seo-values"
import { UUID_PATTERN } from "@/lib/cms/fields"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDb } from "@/lib/server/db/client"
import { adminUsers } from "@/lib/server/db/schema"
import { getAppUrl } from "@/lib/server/env"
import { caseStudyToInput, getCaseStudy } from "@/lib/server/services/case-study-service"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { listRevisions } from "@/lib/server/services/revisions"
import { getSeoRecord } from "@/lib/server/services/seo-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit case study" }

export default async function EditCaseStudyPage({ params }: PageProps<"/admin/case-studies/[id]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "case_studies.view")) return <AccessDenied what="case studies" />
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const row = await getCaseStudy(id)
  if (!row) notFound()
  const [media, revisions, seoRecord, updatedBy] = await Promise.all([
    getMediaSummaries([row.coverImageId ?? "", ...row.gallery.map((item) => item.mediaId)]),
    listRevisions("case_study", id),
    can(admin, "seo.view") ? getSeoRecord("case_study", id) : null,
    row.updatedById ? getDb().select({ name: adminUsers.name }).from(adminUsers).where(eq(adminUsers.id, row.updatedById)) : [],
  ])
  const ogImage = seoRecord?.ogImageId ? (await getMediaSummaries([seoRecord.ogImageId])).get(seoRecord.ogImageId) ?? null : null
  const hasUnpublishedChanges = row.status === "published" && Boolean(row.publishedAt && row.updatedAt > row.publishedAt)
  return (
    <>
      <PageHeader
        title={row.title}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Case studies", href: "/admin/case-studies" }, { label: row.title }]}
        meta={
          <>
            <StatusBadge status={row.status} />
            {hasUnpublishedChanges && (
              <Badge tone="amber" dot={false}>
                Draft differs from live
              </Badge>
            )}
          </>
        }
      />
      <CaseStudyEditor
        key={row.updatedAt.toISOString()}
        initial={caseStudyToInput(row)}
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
          edit: can(admin, "case_studies.edit"),
          publish: can(admin, "case_studies.publish"),
          delete: can(admin, "case_studies.delete"),
          seo: can(admin, "seo.edit"),
          uploadMedia: can(admin, "media.create"),
        }}
      />
    </>
  )
}
