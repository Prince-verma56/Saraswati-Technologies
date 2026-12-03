import type { Metadata } from "next"
import Link from "next/link"
import { DataTable, listHref, MobileRow, Td, Th, Tr } from "@/components/admin/ui/data-table"
import { AccessDenied, Badge, PageHeader } from "@/components/admin/ui/primitives"
import { Button } from "@/components/ui/button"
import { formatRelative } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { listSeoTargets } from "@/lib/server/services/seo-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "SEO management" }

const TYPE_LABELS = { page: "Pages", service: "Services", case_study: "Case studies", job: "Careers" } as const

export default async function SeoPage({ searchParams }: PageProps<"/admin/seo">) {
  const admin = await requireAdminPage()
  if (!can(admin, "seo.view")) return <AccessDenied what="SEO settings" />
  const params = await searchParams
  const type = typeof params.type === "string" && params.type in TYPE_LABELS ? (params.type as keyof typeof TYPE_LABELS) : undefined
  const issuesOnly = params.issues === "1"
  const all = await listSeoTargets()
  const targets = all.filter((target) => (!type || target.targetType === type) && (!issuesOnly || target.warnings.length > 0 || (target.record && !target.record.robotsIndex)))
  const now = new Date()

  return (
    <>
      <PageHeader
        title="SEO management"
        description="Titles, descriptions, canonical URLs, social previews and indexing controls. Changes go live on save; empty fields fall back to each page's built-in metadata."
        breadcrumbs={[{ label: "Dashboard", href: "/admin" }, { label: "SEO" }]}
      />
      <nav aria-label="Filter" className="mb-4 flex flex-wrap gap-1">
        {[{ value: undefined, label: "All" }, ...Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))].map((tab) => (
          <Link
            key={tab.label}
            href={listHref("/admin/seo", params, { type: tab.value ?? null })}
            className={cn("rounded-lg px-3 py-1.5 text-[13px] font-semibold", type === tab.value ? "bg-white text-ink shadow-sm ring-1 ring-[#e3e8f2]" : "text-muted-foreground hover:text-ink")}
          >
            {tab.label}
          </Link>
        ))}
        <Link
          href={listHref("/admin/seo", params, { issues: issuesOnly ? null : "1" })}
          className={cn("ml-auto rounded-lg px-3 py-1.5 text-[13px] font-semibold", issuesOnly ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "text-muted-foreground hover:text-ink")}
        >
          Needs attention only
        </Link>
      </nav>
      <DataTable
        mobile={targets.map((target) => (
          <MobileRow
            key={`${target.targetType}:${target.targetKey}`}
            href={`/admin/seo/${target.targetType}/${target.targetKey}`}
            title={target.title}
            subtitle={target.route}
            badge={target.warnings.length ? <Badge tone="amber">{target.warnings.length}</Badge> : <Badge tone="green">OK</Badge>}
          />
        ))}
      >
        <thead>
          <tr>
            <Th>Page</Th>
            <Th>Meta title</Th>
            <Th>Indexing</Th>
            <Th>Notes</Th>
            <Th>Updated</Th>
            <Th align="right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {targets.map((target) => (
            <Tr key={`${target.targetType}:${target.targetKey}`}>
              <Td>
                <p className="font-semibold text-ink">{target.title}</p>
                <p className="font-mono text-[11.5px] text-muted-foreground">
                  {target.route} · {TYPE_LABELS[target.targetType]}
                  {target.important && " · primary"}
                </p>
              </Td>
              <Td className="max-w-xs">
                {target.record?.metaTitle ? <span className="line-clamp-2">{target.record.metaTitle}</span> : <span className="text-muted-foreground">Built-in</span>}
              </Td>
              <Td>
                {target.record && !target.record.robotsIndex ? <Badge tone="red">noindex</Badge> : <Badge tone="green">Indexable</Badge>}
              </Td>
              <Td>
                {target.warnings.length === 0 ? (
                  <span className="text-[12.5px] text-muted-foreground">None</span>
                ) : (
                  <ul className="space-y-0.5 text-[12px] text-[#7a4a00]">
                    {target.warnings.slice(0, 2).map((warning) => (
                      <li key={warning.message}>{warning.message}</li>
                    ))}
                  </ul>
                )}
              </Td>
              <Td>{target.record ? formatRelative(target.record.updatedAt.toISOString(), now) : "—"}</Td>
              <Td align="right">
                <Button variant="outline" size="sm" className="rounded-md" render={<Link href={`/admin/seo/${target.targetType}/${target.targetKey}`} />}>
                  {can(admin, "seo.edit") ? "Edit" : "View"}
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </DataTable>
    </>
  )
}
