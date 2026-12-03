import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, FilePlus2, ImagePlus, Inbox, Layers, Sparkles, UserPlus } from "lucide-react"
import { AccessDenied, Badge, EmptyState, Metric, PageHeader, Panel, StatusBadge } from "@/components/admin/ui/primitives"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDashboard } from "@/lib/server/services/dashboard-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Dashboard" }

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now))
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
}

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const admin = await requireAdminPage()
  if (!can(admin, "dashboard.view")) return <AccessDenied what="the dashboard" />
  const [data, params] = await Promise.all([getDashboard(admin), searchParams])
  const now = new Date()
  const { metrics } = data

  const quickActions = [
    can(admin, "services.create") && { label: "New service", href: "/admin/services/new", icon: Layers },
    can(admin, "content.edit") && { label: "Edit homepage", href: "/admin/content/home", icon: FilePlus2 },
    can(admin, "media.create") && { label: "Upload media", href: "/admin/media?upload=1", icon: ImagePlus },
    can(admin, "enquiries.view") && { label: "Open enquiries", href: "/admin/enquiries?status=new", icon: Inbox },
    can(admin, "users.create") && { label: "Invite administrator", href: "/admin/users?invite=1", icon: UserPlus },
  ].filter(Boolean) as { label: string; href: string; icon: typeof Layers }[]

  const trendMax = Math.max(1, ...(data.trend ?? []).map((point) => point.count))
  const trendTotal = (data.trend ?? []).reduce((sum, point) => sum + point.count, 0)

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${admin.user.name.split(" ")[0]}`}
        description="An overview of website content, enquiries and administrator activity."
        meta={params.welcome ? <Badge tone="violet">Setup complete — welcome to the Admin Control Center</Badge> : undefined}
      />

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {metrics.openEnquiries !== null && (
          <Metric label="Open enquiries" value={metrics.openEnquiries} hint={`${metrics.newEnquiries ?? 0} new · ${metrics.enquiriesLastWeek ?? 0} in the last 7 days`} href="/admin/enquiries" tone="blue" />
        )}
        {metrics.publishedPages !== null && <Metric label="Published pages" value={metrics.publishedPages} hint="Managed public pages live" href="/admin/content" tone="violet" />}
        {metrics.activeServices !== null && <Metric label="Active services" value={metrics.activeServices} hint={`${metrics.draftServices ?? 0} in draft`} href="/admin/services" tone="green" />}
        {metrics.publishedCaseStudies !== null && <Metric label="Published case studies" value={metrics.publishedCaseStudies} href="/admin/case-studies" tone="amber" />}
        {metrics.activeJobs !== null && <Metric label="Active job listings" value={metrics.activeJobs} href="/admin/careers" tone="green" />}
        {metrics.administrators !== null && <Metric label="Administrator accounts" value={metrics.administrators} href="/admin/users" tone="violet" />}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {data.recentEnquiries && (
            <Panel
              title="Recent enquiries"
              description="Latest submissions from the website contact form."
              actions={
                <Link href="/admin/enquiries" className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
                  View all <ArrowRight className="size-3.5" />
                </Link>
              }
              bodyClassName="p-0"
            >
              {data.recentEnquiries.length === 0 ? (
                <EmptyState icon={<Inbox className="size-5" />} title="No enquiries yet" description="Submissions from the public contact form will appear here." />
              ) : (
                <ul className="divide-y divide-[#edf1f7]">
                  {data.recentEnquiries.map((enquiry) => (
                    <li key={enquiry.id}>
                      <Link href={`/admin/enquiries/${enquiry.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[#f8faff]">
                        <span className="hidden w-24 shrink-0 font-mono text-[12px] font-semibold text-muted-foreground sm:block">{enquiry.reference}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold text-ink">{enquiry.fullName}</span>
                          <span className="block truncate text-[12.5px] text-muted-foreground">{[enquiry.company, enquiry.interest].filter(Boolean).join(" · ") || "General enquiry"}</span>
                        </span>
                        <span className="hidden text-[12px] text-muted-foreground md:block" title={formatDateTime(enquiry.createdAt)}>
                          {formatRelative(enquiry.createdAt, now)}
                        </span>
                        <StatusBadge status={enquiry.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {data.trend && trendTotal > 0 && (
            <Panel title="Enquiries per week" description="Submissions over the last eight weeks.">
              <div className="flex h-40 items-end gap-2" role="img" aria-label={`Enquiries per week: ${data.trend.map((point) => point.count).join(", ")}`}>
                {data.trend.map((point) => (
                  <div key={point.week} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold tabular-nums text-ink">{point.count}</span>
                    <div className="w-full rounded-t-md bg-gradient-to-t from-primary to-[#7aa6ff]" style={{ height: `${Math.max(4, (point.count / trendMax) * 110)}px` }} />
                    <span className="text-[10.5px] text-muted-foreground">{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${point.week}T00:00:00Z`))}</span>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {data.contentActivity && (
            <Panel title="Latest content changes" bodyClassName="p-0">
              {data.contentActivity.length === 0 ? (
                <EmptyState title="No content changes yet" description="Edits to pages, services, media and SEO will be listed here." />
              ) : (
                <ActivityList items={data.contentActivity} now={now} />
              )}
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          {quickActions.length > 0 && (
            <Panel title="Quick actions">
              <div className="grid grid-cols-2 gap-2">
                {quickActions.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group flex flex-col gap-2 rounded-xl border border-[#e8edf5] bg-[#fbfcfe] p-3 text-[13px] font-semibold text-ink transition-[border-color,background-color] hover:border-primary/35 hover:bg-[#f5f8ff]"
                  >
                    <action.icon className="size-4 text-primary" aria-hidden="true" />
                    {action.label}
                  </Link>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Needs attention" description="Generated from current data.">
            {data.attention.length === 0 ? (
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Sparkles className="size-4 text-emerald-500" /> Nothing needs attention right now.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.attention.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-[#f6f8fc]">
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.tone === "warning" ? "bg-amber-500" : "bg-primary")} />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-ink">{item.label}</span>
                        <span className="block text-xs text-muted-foreground">{item.detail}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {data.recentServices && data.recentServices.length > 0 && (
            <Panel title="Recently updated services" bodyClassName="p-0">
              <ul className="divide-y divide-[#edf1f7]">
                {data.recentServices.map((service) => (
                  <li key={service.id}>
                    <Link href={`/admin/services/${service.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#f8faff]">
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold text-ink">{service.title}</span>
                        <span className="block text-xs text-muted-foreground">{formatRelative(service.updatedAt, now)}</span>
                      </span>
                      <StatusBadge status={service.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {data.activity && (
            <Panel
              title="Administrator activity"
              actions={
                <Link href="/admin/audit-logs" className="text-[13px] font-semibold text-primary hover:underline">
                  Audit log
                </Link>
              }
              bodyClassName="p-0"
            >
              <ActivityList items={data.activity} now={now} />
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}

function ActivityList({ items, now }: { items: { id: number; action: string; summary: string; actorEmail: string | null; occurredAt: string }[]; now: Date }) {
  if (items.length === 0) return <p className="px-5 py-6 text-center text-[13px] text-muted-foreground">No activity recorded yet.</p>
  return (
    <ol className="divide-y divide-[#edf1f7]">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3 px-5 py-3">
          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gradient-to-br from-primary to-brand-violet" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[13px] leading-snug text-ink">{item.summary}</p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {item.actorEmail ?? "System"} · <span title={formatDateTime(item.occurredAt)}>{formatRelative(item.occurredAt, now)}</span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
