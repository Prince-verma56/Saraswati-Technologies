import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink, Layers, PenLine, SearchCheck } from "lucide-react"
import { DataTable, MobileRow, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { AccessDenied, Badge, PageHeader, SectionLabel, StatusBadge } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listPages } from "@/lib/server/services/page-service"
import { listSeoTargets } from "@/lib/server/services/seo-service"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Page content" }

export default async function ContentPage() {
  const admin = await requireAdminPage()
  if (!can(admin, "content.view")) return <AccessDenied what="page content" />
  const [pages, seoTargets] = await Promise.all([listPages(), can(admin, "seo.view") ? listSeoTargets() : null])
  const now = new Date()
  const groups = ["Main pages", "Listings", "Legal"] as const
  const seoFor = (key: string) => seoTargets?.find((target) => target.targetType === "page" && target.targetKey === key)

  return (
    <>
      <PageHeader
        title="Page content"
        description="Structured, section-based content for the public pages. Edits are drafts until the page is published; every publish is kept as a revision."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Page content" }]}
        meta={
          <>
            <Badge tone="neutral" dot={false}>{pages.length} managed pages</Badge>
            <Badge tone="green" dot={false}>{pages.filter((page) => page.status === "published").length} published</Badge>
            {pages.some((page) => page.hasUnpublishedChanges && page.status === "published") && (
              <Badge tone="amber" dot={false}>{pages.filter((page) => page.hasUnpublishedChanges && page.status === "published").length} with unpublished edits</Badge>
            )}
          </>
        }
      />
      <div className="space-y-6">
        {groups.map((group) => {
          const rows = pages.filter((page) => page.group === group)
          return (
            <section key={group} aria-labelledby={`group-${group}`}>
              <div className="mb-2 flex items-baseline gap-2 px-1">
                <SectionLabel id={`group-${group}`}>{group}</SectionLabel>
                <span className="text-[11px] font-semibold tabular-nums text-[#b4bfd4]">{rows.length}</span>
              </div>
              <DataTable
                mobile={rows.map((page) => (
                  <MobileRow
                    key={page.key}
                    href={`/admin/content/${page.key}`}
                    title={page.title}
                    subtitle={page.route}
                    meta={page.draftUpdatedAt ? `Updated ${formatRelative(page.draftUpdatedAt, now)}` : undefined}
                    badge={<StatusBadge status={page.status} />}
                  />
                ))}
              >
                <thead>
                  <tr>
                    <Th>Page</Th>
                    <Th>Status</Th>
                    <Th>Last updated</Th>
                    {seoTargets && <Th>SEO</Th>}
                    <Th align="right">
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((page) => {
                    const seo = seoFor(page.key)
                    return (
                      <Tr key={page.key}>
                        <Td>
                          <Link href={`/admin/content/${page.key}`} className="font-semibold text-ink hover:text-primary">
                            {page.title}
                          </Link>
                          <p className="font-mono text-[11.5px] text-muted-foreground">{page.route}</p>
                        </Td>
                        <Td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={page.status} />
                            {page.hasUnpublishedChanges && page.status === "published" && (
                              <Badge tone="amber" dot={false}>
                                Unpublished edits
                              </Badge>
                            )}
                            {page.status !== "published" && !page.liveWithoutPublish && (
                              <Badge tone="neutral" dot={false}>
                                Offline
                              </Badge>
                            )}
                          </div>
                        </Td>
                        <Td>
                          {page.draftUpdatedAt ? <span title={formatDateTime(page.draftUpdatedAt)}>{formatRelative(page.draftUpdatedAt, now)}</span> : "—"}
                          {page.updatedByName && <p className="text-[11.5px] text-muted-foreground">{page.updatedByName}</p>}
                        </Td>
                        {seoTargets && (
                          <Td>
                            {seo && seo.warnings.length === 0 ? (
                              <Badge tone="green">Complete</Badge>
                            ) : seo?.record ? (
                              <Badge tone="amber">{seo.warnings.length} note{seo.warnings.length === 1 ? "" : "s"}</Badge>
                            ) : (
                              <Badge tone="neutral">Built-in</Badge>
                            )}
                          </Td>
                        )}
                        <Td align="right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" className="rounded-lg text-muted-foreground hover:text-ink" render={<a href={`/api/preview?path=${encodeURIComponent(page.route)}`} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${page.title}`} />}>
                              <ExternalLink className="size-3.5" /> <span className="hidden xl:inline">Preview</span>
                            </Button>
                            {can(admin, "seo.view") && (
                              <Button variant="ghost" size="sm" className="rounded-lg text-muted-foreground hover:text-ink" render={<Link href={`/admin/seo/page/${page.key}`} aria-label={`SEO for ${page.title}`} />}>
                                <SearchCheck className="size-3.5" /> <span className="hidden xl:inline">SEO</span>
                              </Button>
                            )}
                            <Button variant="outline" size="sm" className="rounded-lg" render={<Link href={`/admin/content/${page.key}`} />}>
                              <PenLine className="size-3.5" /> {can(admin, "content.edit") ? "Open editor" : "Open"}
                            </Button>
                          </div>
                        </Td>
                      </Tr>
                    )
                  })}
                </tbody>
              </DataTable>
            </section>
          )
        })}

        <section aria-labelledby="group-templates">
          <SectionLabel id="group-templates" className="mb-2 px-1">
            Templates
          </SectionLabel>
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#d3dcea] bg-white/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#eef3ff,#f3eeff)] text-primary ring-1 ring-inset ring-[#e2e9ff]">
                <Layers className="size-4" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-ink">Service detail pages</p>
                <p className="text-[13px] text-muted-foreground">
                  Each service&apos;s page at <span className="font-mono">/services/[slug]</span> is generated from its entry in the Services module.
                </p>
              </div>
            </div>
            {can(admin, "services.view") && (
              <Button variant="outline" className="rounded-lg" render={<Link href="/admin/services" />}>
                Manage services
              </Button>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
