import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChevronRight,
  FilePlus2,
  FileText,
  ImagePlus,
  Inbox,
  Layers,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react"
import { AccessDenied, Badge, EmptyState, InitialsAvatar, Panel, StatusBadge, surface, surfaceDark } from "@/components/admin/ui/primitives"
import { MediaThumb } from "@/components/admin/ui/media-picker"
import { formatDateTime, formatRelative } from "@/lib/admin/format"
import { can } from "@/lib/server/auth/guards"
import { requireAdminPage } from "@/lib/server/auth/page-guard"
import { getDashboard } from "@/lib/server/services/dashboard-service"
import { getMediaSummaries } from "@/lib/server/services/media-service"
import { cn } from "@/lib/utils"

/** Per-request admin page: the session is verified on the server before it renders. */
export const instant = false

export const metadata: Metadata = { title: "Dashboard" }

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now))
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
}

const ACTION_TINTS = [
  "bg-[#e9f1ff] text-[#1559d6]",
  "bg-[#f1edff] text-[#5b3fd6]",
  "bg-[#e8f8f0] text-[#0f7a4a]",
  "bg-[#fff2e2] text-[#9a5b00]",
  "bg-[#e8f4fb] text-[#0b6796]",
  "bg-[#ffecef] text-[#c0183b]",
]

/** Big bare numeral with a small label, like the reference's header trio. */
function HeadlineStat({ value, label, href }: { value: number; label: string; href: string }) {
  return (
    <Link href={href} className="group rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <span className="block font-[family-name:var(--font-display)] text-[2.5rem] font-bold leading-none tracking-[-0.04em] text-ink transition-colors group-hover:text-primary sm:text-[2.75rem]">
        {value}
      </span>
      <span className="mt-1 block text-[12px] font-medium text-muted-foreground">{label}</span>
    </Link>
  )
}

/** Content-mix pill, like the reference's Interviews/Hired/Project-time chips. */
function MixPill({ kind, children, href }: { kind: "navy" | "blue" | "outline" | "striped"; children: React.ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold transition-[filter,border-color] hover:brightness-[1.06]",
        kind === "navy" && "bg-[#0d1d52] text-white",
        kind === "blue" && "bg-primary text-white",
        kind === "outline" && "border border-[#d7deeb] bg-white text-ink hover:border-primary/40",
        kind === "striped" &&
          "border border-[#d7deeb] bg-[repeating-linear-gradient(135deg,#eef2f9_0px,#eef2f9_5px,#ffffff_5px,#ffffff_10px)] text-[#4b5673] hover:border-primary/40"
      )}
    >
      {children}
    </Link>
  )
}

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const admin = await requireAdminPage()
  if (!can(admin, "dashboard.view")) return <AccessDenied what="the dashboard" />
  const [data, params] = await Promise.all([getDashboard(admin), searchParams])
  const now = new Date()
  const { metrics, pagesSummary } = data
  const serviceCovers = await getMediaSummaries((data.recentServices ?? []).map((service) => service.coverImageId ?? ""))

  const quickActions = [
    can(admin, "services.create") && { label: "New service", detail: "Add a catalogue entry", href: "/admin/services/new", icon: Layers },
    can(admin, "content.edit") && { label: "Edit homepage", detail: "Sections, hero and copy", href: "/admin/content/home", icon: FilePlus2 },
    can(admin, "media.create") && { label: "Upload media", detail: "Images for pages and services", href: "/admin/media?upload=1", icon: ImagePlus },
    can(admin, "enquiries.view") && { label: "Open enquiries", detail: "Reply to new submissions", href: "/admin/enquiries?status=new", icon: Inbox },
    can(admin, "case_studies.create") && { label: "Add case study", detail: "Publish a client story", href: "/admin/case-studies/new", icon: Trophy },
    can(admin, "users.create") && { label: "Invite administrator", detail: "Send a one-time invite link", href: "/admin/users?invite=1", icon: UserPlus },
  ].filter(Boolean) as { label: string; detail: string; href: string; icon: typeof Layers }[]

  const trend = data.trend ?? []
  const trendMax = Math.max(1, ...trend.map((point) => point.count))
  const trendTotal = trend.reduce((sum, point) => sum + point.count, 0)
  const peakIndex = trend.reduce((best, point, index) => (point.count > (trend[best]?.count ?? 0) ? index : best), 0)
  const weekLabel = (week: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(`${week}T00:00:00Z`))

  const publishedServices = metrics.activeServices ?? 0
  const draftServices = metrics.draftServices ?? 0
  const totalServices = publishedServices + draftServices
  const publishedShare = totalServices > 0 ? Math.round((publishedServices / totalServices) * 100) : 0
  const healthPercent = pagesSummary && pagesSummary.total > 0 ? Math.round((pagesSummary.published / pagesSummary.total) * 100) : null
  const groupTints = ["bg-[#0d1d52]", "bg-primary", "bg-[#b9c6dd]"]

  return (
    <>
      {/* ── Greeting band: date, display greeting, content-mix pills, headline numbers ── */}
      <div className="mb-6 flex flex-col gap-5 sm:mb-7 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-muted-foreground">
            {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(now)}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-[2rem] font-bold leading-tight tracking-[-0.035em] text-ink sm:text-[2.5rem]">
            {greeting(now)}, {admin.user.name.split(" ")[0]}
          </h1>
          {params.welcome && (
            <div className="mt-2">
              <Badge tone="violet">Setup complete — welcome to the Admin Control Center</Badge>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {metrics.publishedPages !== null && (
              <MixPill kind="navy" href="/admin/content">
                <FileText className="size-3.5" /> {metrics.publishedPages} pages live
              </MixPill>
            )}
            {metrics.activeServices !== null && (
              <MixPill kind="blue" href="/admin/services">
                <Layers className="size-3.5" /> {metrics.activeServices} services
              </MixPill>
            )}
            {metrics.publishedCaseStudies !== null && (
              <MixPill kind="outline" href="/admin/case-studies">
                <Trophy className="size-3.5" /> {metrics.publishedCaseStudies} case studies
              </MixPill>
            )}
            {metrics.activeJobs !== null && (
              <MixPill kind="outline" href="/admin/careers">
                <BriefcaseBusiness className="size-3.5" /> {metrics.activeJobs} open jobs
              </MixPill>
            )}
            {metrics.draftServices !== null && metrics.draftServices > 0 && (
              <MixPill kind="striped" href="/admin/services?status=draft">
                {metrics.draftServices} in draft
              </MixPill>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-end gap-8 xl:gap-10">
          {metrics.openEnquiries !== null && <HeadlineStat value={metrics.openEnquiries} label="Open enquiries" href="/admin/enquiries" />}
          {metrics.enquiriesLastWeek !== null && <HeadlineStat value={metrics.enquiriesLastWeek} label="New this week" href="/admin/enquiries?status=new" />}
          {metrics.administrators !== null && <HeadlineStat value={metrics.administrators} label="Administrators" href="/admin/users" />}
        </div>
      </div>

      {/* ── Bento row 1: brand visual · enquiry rhythm · catalogue ring · publishing health ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="group relative block min-h-[15rem] overflow-hidden rounded-[1.5rem] border border-[#12245e] bg-[#0d1d52] shadow-[0_18px_44px_-24px_rgba(13,29,82,0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:col-span-2 xl:col-span-4"
        >
          <Image
            src="/images/hero/HeroFinalImg.png"
            alt=""
            fill
            sizes="(max-width: 1280px) 100vw, 32vw"
            className="object-cover object-[64%_30%] opacity-90 transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(185deg,rgba(9,20,56,0.18)_30%,rgba(9,20,56,0.86)_82%)]" />
          <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-400" /> Public website
          </span>
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-display)] text-[1.2rem] font-bold leading-tight tracking-[-0.02em] text-white">Saraswati Technologies</p>
              <p className="mt-0.5 truncate text-[12px] text-white/70">
                {[metrics.publishedPages !== null && `${metrics.publishedPages} pages`, metrics.activeServices !== null && `${metrics.activeServices} services`]
                  .filter(Boolean)
                  .join(" · ") || "saraswatitechnologies.in"}{" "}
                live
              </p>
            </div>
            <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-ink transition-transform group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0">
              Open site <ArrowUpRight className="size-3.5" />
            </span>
          </div>
        </a>

        {metrics.enquiriesLastWeek !== null && (
          <div className={cn(surface, "flex flex-col rounded-[1.5rem] p-5 xl:col-span-3")}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink">Enquiry rhythm</p>
              <Link
                href="/admin/enquiries"
                aria-label="Open enquiries"
                className="flex size-8 items-center justify-center rounded-full border border-[#e3e8f2] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[2.25rem] font-bold leading-none tracking-[-0.03em] text-ink">
              {metrics.enquiriesLastWeek}
              <span className="ml-2 align-middle text-[12.5px] font-medium tracking-normal text-muted-foreground">this week</span>
            </p>
            {trendTotal > 0 ? (
              <div className="mt-auto flex items-end gap-1.5 pt-4" role="img" aria-label={`Enquiries per week over eight weeks: ${trend.map((point) => point.count).join(", ")}`}>
                {trend.map((point, index) => (
                  <div key={point.week} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    {index === peakIndex && point.count > 0 && (
                      <span className="rounded-full bg-[#0d1d52] px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-white">{point.count}</span>
                    )}
                    <div
                      className={cn("w-full rounded-full", index === peakIndex && point.count > 0 ? "bg-primary" : "bg-[#dfe7f4]")}
                      style={{ height: `${Math.max(10, (point.count / trendMax) * 72)}px` }}
                    />
                    <span className={cn("w-full truncate text-center text-[9.5px] text-muted-foreground", index % 2 === 1 && "invisible sm:visible")}>{weekLabel(point.week)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-auto pt-4 text-[12.5px] leading-relaxed text-muted-foreground">No submissions in the last eight weeks yet. New enquiries will chart here.</p>
            )}
          </div>
        )}

        {metrics.activeServices !== null && (
          <div className={cn(surface, "flex flex-col rounded-[1.5rem] p-5 xl:col-span-3")}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink">Service catalogue</p>
              <Link
                href="/admin/services"
                aria-label="Manage services"
                className="flex size-8 items-center justify-center rounded-full border border-[#e3e8f2] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
            <div className="mt-3 flex flex-1 items-center justify-center gap-5">
              <div
                className="relative flex size-28 shrink-0 items-center justify-center rounded-full"
                style={{
                  background:
                    totalServices > 0
                      ? `conic-gradient(var(--primary) 0 ${publishedShare}%, #7356f5 ${publishedShare}% 100%)`
                      : "conic-gradient(#e4eaf4 0 100%)",
                }}
                role="img"
                aria-label={`${publishedServices} published and ${draftServices} draft services`}
              >
                <div className="flex size-[5.4rem] flex-col items-center justify-center rounded-full bg-white">
                  <span className="font-[family-name:var(--font-display)] text-[1.6rem] font-bold leading-none tracking-[-0.03em] text-ink">{totalServices}</span>
                  <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">services</span>
                </div>
              </div>
              <ul className="space-y-2.5 text-[12.5px]">
                <li className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
                  <span className="font-semibold text-ink">{publishedServices}</span>
                  <span className="text-muted-foreground">published</span>
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2.5 rounded-full bg-brand-violet" />
                  <span className="font-semibold text-ink">{draftServices}</span>
                  <span className="text-muted-foreground">in draft</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {healthPercent !== null && pagesSummary && (
          <div className={cn(surface, "flex flex-col rounded-[1.5rem] p-5 xl:col-span-2")}>
            <p className="text-[13px] font-semibold text-ink">Publishing</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-[2.25rem] font-bold leading-none tracking-[-0.03em] text-ink">{healthPercent}%</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {pagesSummary.published} of {pagesSummary.total} pages live
            </p>
            <div className="mt-auto space-y-2.5 pt-4">
              {pagesSummary.groups.map((group, index) => (
                <div key={group.group}>
                  <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
                    <span>{group.group}</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {group.published}/{group.total}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#eaeff7]">
                    <div className={cn("h-full rounded-full", groupTints[index % groupTints.length])} style={{ width: `${group.total > 0 ? (group.published / group.total) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Bento row 2: quick actions · enquiry inbox · dark action centre ── */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        {quickActions.length > 0 && (
          <Panel title="Quick actions" className="rounded-[1.5rem] xl:col-span-3" bodyClassName="p-2">
            <ul className="divide-y divide-[#f0f3f8]">
              {quickActions.map((action, index) => (
                <li key={action.href}>
                  <Link href={action.href} className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-[#f6f8fc]">
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl [&>svg]:size-4", ACTION_TINTS[index % ACTION_TINTS.length])}>
                      <action.icon aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">{action.label}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{action.detail}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#c3ccdb] transition-transform group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {data.recentEnquiries && (
          <Panel
            title="Recent enquiries"
            description="Latest submissions from the website contact form."
            className="rounded-[1.5rem] xl:col-span-6"
            actions={
              <Link href="/admin/enquiries" className="inline-flex items-center gap-1 rounded text-[13px] font-semibold text-primary hover:underline">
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
                    <Link href={`/admin/enquiries/${enquiry.id}`} className="flex items-center gap-3.5 px-5 py-3 transition-colors hover:bg-[#f8faff]">
                      <InitialsAvatar name={enquiry.fullName} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-ink">{enquiry.fullName}</span>
                        <span className="block truncate text-[12.5px] text-muted-foreground">{[enquiry.company, enquiry.interest].filter(Boolean).join(" · ") || "General enquiry"}</span>
                      </span>
                      <span className="hidden shrink-0 text-[12px] text-muted-foreground md:block" title={formatDateTime(enquiry.createdAt)}>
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

        {/* Dark action centre: the reference's dark rounded task card, in navy. */}
        <section className={cn(surfaceDark, "flex flex-col rounded-[1.5rem] xl:col-span-3")} aria-label="Needs attention and recent activity">
          <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-white">Needs attention</h2>
            <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-white">{data.attention.length}</span>
          </header>
          <div className="flex-1 p-3">
            {data.attention.length === 0 ? (
              <p className="flex items-start gap-2.5 rounded-xl bg-white/[0.06] p-3 text-[12.5px] leading-relaxed text-white/80">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-emerald-300" /> Nothing needs attention right now. Generated from current data — never invented.
              </p>
            ) : (
              <ul className="space-y-1">
                {data.attention.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="group flex items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-white/[0.07]">
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.tone === "warning" ? "bg-amber-400" : "bg-[#8fb4ff]")} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-semibold leading-snug text-white/95">{item.label}</span>
                        <span className="block text-[11px] text-white/55">{item.detail}</span>
                      </span>
                      <ChevronRight aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {data.activity && data.activity.length > 0 && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="px-2.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45">Latest activity</p>
                <ul>
                  {data.activity.slice(0, 4).map((item) => (
                    <li key={item.id} className="flex gap-2.5 px-2.5 py-1.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-1.5 size-1.5 shrink-0 rounded-full",
                          /failed|rate_limited|suspended|revoked/.test(item.action) ? "bg-[#ff7d8a]" : /publish|login$|setup/.test(item.action) ? "bg-emerald-400" : "bg-[#8fb4ff]"
                        )}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[12px] leading-snug text-white/85">{item.summary}</p>
                        <p className="text-[10.5px] text-white/45">
                          {item.actorEmail ?? "System"} · <span title={formatDateTime(item.occurredAt)}>{formatRelative(item.occurredAt, now)}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {data.activity && (
            <footer className="border-t border-white/10 p-3">
              <Link
                href="/admin/audit-logs"
                className="flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/10 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/15"
              >
                Open the audit log <ArrowRight className="size-3.5" />
              </Link>
            </footer>
          )}
        </section>
      </div>

      {/* ── Bento row 3: services with covers · content change timeline ── */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        {data.recentServices && data.recentServices.length > 0 && (
          <Panel
            title="Recently updated services"
            className="rounded-[1.5rem] xl:col-span-5"
            actions={
              <Link href="/admin/services" className="rounded text-[13px] font-semibold text-primary hover:underline">
                All services
              </Link>
            }
            bodyClassName="p-0"
          >
            <ul className="divide-y divide-[#edf1f7]">
              {data.recentServices.map((service) => (
                <li key={service.id}>
                  <Link href={`/admin/services/${service.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-[#f8faff]">
                    <MediaThumb media={service.coverImageId ? serviceCovers.get(service.coverImageId) ?? null : null} className="h-10 w-14 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-ink">{service.title}</span>
                      <span className="block text-xs text-muted-foreground">Updated {formatRelative(service.updatedAt, now)}</span>
                    </span>
                    <StatusBadge status={service.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {data.contentActivity && (
          <Panel
            title="Latest content changes"
            description="Edits across pages, services, media and SEO."
            className="rounded-[1.5rem] xl:col-span-7"
            bodyClassName="p-0"
          >
            {data.contentActivity.length === 0 ? (
              <EmptyState title="No content changes yet" description="Edits to pages, services, media and SEO will be listed here." />
            ) : (
              <ol className="px-5 py-4">
                {data.contentActivity.map((item, index) => (
                  <li key={item.id} className="relative flex gap-3.5 pb-4 last:pb-0">
                    {index < data.contentActivity!.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 h-full w-px bg-[#e8edf5]" />}
                    <span aria-hidden="true" className="relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-white bg-gradient-to-br from-primary to-brand-violet shadow-[0_0_0_1px_#dbe4f2]" />
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug text-ink">{item.summary}</p>
                      <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                        {item.actorEmail ?? "System"} · <span title={formatDateTime(item.occurredAt)}>{formatRelative(item.occurredAt, now)}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        )}
      </div>
    </>
  )
}
