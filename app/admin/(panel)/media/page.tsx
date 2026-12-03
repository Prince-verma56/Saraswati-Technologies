import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { AlertTriangle, Images } from "lucide-react"
import { MediaDetailSheet, MediaUploadButton } from "@/components/admin/media/media-library-client"
import { listHref, Pagination } from "@/components/admin/ui/data-table"
import { ListToolbar } from "@/components/admin/ui/list-toolbar"
import { AccessDenied, EmptyState, PageHeader, surface } from "@/components/admin/ui/primitives"
import { parsePaging } from "@/lib/admin/format"
import { formatBytes, MEDIA_CATEGORIES, MEDIA_CATEGORY_LABELS, type MediaCategory } from "@/lib/admin/validation/media"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getMediaDetail, listMedia } from "@/lib/server/services/media-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Media library" }

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  const admin = await requireAdminPage()
  if (!can(admin, "media.view")) return <AccessDenied what="the media library" />
  const params = await searchParams
  const { page, q, sort, one } = parsePaging(params, 24)
  const category = MEDIA_CATEGORIES.includes(one("category") as MediaCategory) ? (one("category") as MediaCategory) : undefined
  const missingAlt = one("missingAlt") === "1"
  const selectedId = one("selected")
  const [{ items, total }, detail] = await Promise.all([
    listMedia({ q, category, sort: sort === "oldest" || sort === "name" ? sort : "newest", page, pageSize: 24, missingAlt }),
    selectedId ? getMediaDetail(selectedId) : null,
  ])
  const filtered = Boolean(q || category || missingAlt)

  return (
    <>
      <PageHeader
        title="Media library"
        description="Images used across the website. Alt text is managed here once and reused wherever the image appears."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Media library" }]}
        actions={can(admin, "media.create") ? <MediaUploadButton autoOpen={one("upload") === "1"} /> : undefined}
      />

      <div className={cn(surface, "mb-4 p-3 sm:p-4")}>
        <Suspense>
          <ListToolbar
            searchPlaceholder="Search name, file or alt text"
            filters={[
              { name: "category", label: "Category", allLabel: "All categories", options: MEDIA_CATEGORIES.map((value) => ({ value, label: MEDIA_CATEGORY_LABELS[value] })) },
              { name: "sort", label: "Sort", allLabel: "Newest first", options: [{ value: "oldest", label: "Oldest first" }, { value: "name", label: "Name A–Z" }] },
            ]}
          >
            <Link
              href={listHref("/admin/media", params, { missingAlt: missingAlt ? null : "1", page: null, selected: null })}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors",
                missingAlt ? "border-amber-300 bg-amber-50 text-amber-900" : "border-[#dfe5ef] bg-white text-muted-foreground hover:text-ink"
              )}
            >
              <AlertTriangle className="size-3.5" /> Missing alt text
            </Link>
          </ListToolbar>
        </Suspense>
      </div>

      {items.length === 0 ? (
        <div className={surface}>
          <EmptyState icon={<Images className="size-5" />} title={filtered ? "No images match" : "No media yet"} description={filtered ? "Try a different search or filter." : "Upload images to use them in pages, services and case studies."} />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {items.map((asset) => (
            <li key={asset.id}>
              <Link
                href={listHref("/admin/media", params, { selected: asset.id })}
                scroll={false}
                className={cn(surface, "group block overflow-hidden transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-[0_8px_24px_-14px_rgba(16,43,117,0.35)]", selectedId === asset.id && "border-primary ring-2 ring-primary/20")}
              >
                <div className="relative aspect-[4/3] bg-[repeating-conic-gradient(#f3f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]">
                  <Image src={asset.url} alt={asset.altText} fill unoptimized sizes="240px" className="object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]" />
                  <div className="absolute left-2 top-2 flex gap-1">
                    {!asset.altText && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-900">No alt</span>}
                    {asset.usageCount > 0 && <span className="rounded-md bg-white/90 px-1.5 py-0.5 text-[10.5px] font-bold text-ink shadow-sm">In use</span>}
                  </div>
                </div>
                <div className="border-t border-[#edf1f7] px-3 py-2">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{asset.displayName}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {MEDIA_CATEGORY_LABELS[asset.category]} · {asset.width && asset.height ? `${asset.width}×${asset.height} · ` : ""}
                    {formatBytes(asset.sizeBytes)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={cn(surface, "mt-4 px-4 py-3")}>
        <Pagination page={page} pageSize={24} total={total} pathname="/admin/media" params={params} />
      </div>

      {detail && (
        <MediaDetailSheet
          key={`${detail.asset.id}-${detail.asset.updatedAt}`}
          asset={detail.asset}
          usages={detail.usages}
          closeHref={listHref("/admin/media", params, { selected: null })}
          permissions={{ edit: can(admin, "media.edit"), delete: can(admin, "media.delete") }}
        />
      )}
    </>
  )
}
