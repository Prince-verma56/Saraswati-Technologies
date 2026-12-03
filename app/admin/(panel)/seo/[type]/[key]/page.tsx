import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { SeoForm } from "@/components/admin/seo/seo-form"
import { AccessDenied, PageHeader } from "@/components/admin/ui/primitives"
import { seoValuesFromRecord } from "@/lib/admin/seo-values"
import { SEO_TARGET_TYPES, type SeoTargetType } from "@/lib/admin/validation/seo"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getAppUrl } from "@/lib/server/env"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { getSeoRecord, listSeoTargets } from "@/lib/server/services/seo-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Edit SEO" }

export default async function EditSeoPage({ params }: PageProps<"/admin/seo/[type]/[key]">) {
  const admin = await requireAdminPage()
  if (!can(admin, "seo.view")) return <AccessDenied what="SEO settings" />
  const { type, key } = await params
  if (!SEO_TARGET_TYPES.includes(type as SeoTargetType)) notFound()
  const target = (await listSeoTargets()).find((item) => item.targetType === type && item.targetKey === key)
  if (!target) notFound()
  const record = await getSeoRecord(target.targetType, target.targetKey)
  const ogImage = record?.ogImageId ? (await getMediaSummaries([record.ogImageId])).get(record.ogImageId) ?? null : null

  return (
    <>
      <PageHeader
        title={`SEO · ${target.title}`}
        description={target.important ? "A primary page: indexing is protected by an extra confirmation." : undefined}
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "SEO", href: "/admin/seo" }, { label: target.title }]}
        meta={<span className="font-mono text-xs text-muted-foreground">{target.route}</span>}
      />
      <SeoForm
        key={record?.updatedAt.toISOString() ?? "new"}
        target={{ type: target.targetType, key: target.targetKey, route: target.route, important: target.important }}
        initial={seoValuesFromRecord(record)}
        ogImage={ogImage}
        defaults={{ title: `${target.title} — built-in title`, description: "Built-in description of this page" }}
        siteOrigin={getAppUrl()}
        canEdit={can(admin, "seo.edit")}
      />
    </>
  )
}
