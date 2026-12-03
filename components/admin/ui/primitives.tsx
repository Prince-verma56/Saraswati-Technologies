import Link from "next/link"
import { ChevronRight, ShieldAlert } from "lucide-react"
import type * as React from "react"
import { cn } from "@/lib/utils"

/** Shared admin surface styles: one place to tune the control-centre look. */
export const surface = "rounded-xl border border-[#e3e8f2] bg-white shadow-[0_1px_2px_rgba(17,26,58,0.04)]"

export interface Crumb {
  label: string
  href?: string
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  meta,
}: {
  title: string
  description?: React.ReactNode
  breadcrumbs?: Crumb[]
  actions?: React.ReactNode
  meta?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2">
            <ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {breadcrumbs.map((crumb, index) => (
                <li key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {index > 0 && <ChevronRight aria-hidden="true" className="size-3 text-[#b4bfd4]" />}
                  {crumb.href ? (
                    <Link href={crumb.href} className="rounded transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="font-medium text-ink/80">
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-[1.375rem] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-2xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 lg:justify-end">{actions}</div>}
    </div>
  )
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn(surface, "overflow-hidden", className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-[#edf1f7] px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  )
}

const TONES = {
  neutral: "bg-[#eef2f8] text-[#4b5673] ring-[#dfe5ef]",
  blue: "bg-[#e9f1ff] text-[#1559d6] ring-[#cfe0ff]",
  violet: "bg-[#f1edff] text-[#5b3fd6] ring-[#e0d8ff]",
  green: "bg-[#e8f8f0] text-[#0f7a4a] ring-[#c8eedb]",
  amber: "bg-[#fff6e6] text-[#9a5b00] ring-[#fbe3b6]",
  red: "bg-[#ffecef] text-[#c0183b] ring-[#ffd0d9]",
} as const
export type Tone = keyof typeof TONES

export function Badge({ tone = "neutral", children, dot = true, className }: { tone?: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset", TONES[tone], className)}>
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  )
}

const STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Published", tone: "green" },
  unpublished: { label: "Unpublished", tone: "amber" },
  archived: { label: "Archived", tone: "neutral" },
  closed: { label: "Closed", tone: "amber" },
  new: { label: "New", tone: "blue" },
  in_progress: { label: "In progress", tone: "violet" },
  active: { label: "Active", tone: "green" },
  invited: { label: "Invited", tone: "blue" },
  suspended: { label: "Suspended", tone: "red" },
}

export function StatusBadge({ status }: { status: string }) {
  const entry = STATUS[status] ?? { label: status, tone: "neutral" as Tone }
  return <Badge tone={entry.tone}>{entry.label}</Badge>
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#eef3ff] text-primary">{icon}</div>}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function AccessDenied({ what = "this area" }: { what?: string }) {
  return (
    <div className={cn(surface, "mx-auto mt-6 max-w-lg")}>
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title="You don't have access"
        description={`Your role does not include permission to view ${what}. Ask a Super Admin if you need it.`}
        action={
          <Link href="/admin" className="text-sm font-semibold text-primary hover:underline">
            Back to dashboard
          </Link>
        }
      />
    </div>
  )
}

export function Metric({ label, value, hint, href, tone = "blue" }: { label: string; value: React.ReactNode; hint?: string; href?: string; tone?: "blue" | "violet" | "green" | "amber" }) {
  const accent = { blue: "from-[#176bff]", violet: "from-[#7356f5]", green: "from-[#14a06a]", amber: "from-[#e59b0c]" }[tone]
  const body = (
    <div className={cn(surface, "group relative h-full overflow-hidden p-4 transition-[border-color,box-shadow] sm:p-5", href && "hover:border-primary/35 hover:shadow-[0_8px_24px_-12px_rgba(16,43,117,0.25)]")}>
      <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r to-transparent opacity-80", accent)} />
      <p className="text-[12.5px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-[1.75rem] font-bold leading-none tracking-[-0.03em] text-ink">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
  return href ? (
    <Link href={href} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      {body}
    </Link>
  ) : (
    body
  )
}

/** Key/value rows for detail panels. */
export function DetailList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y divide-[#edf1f7]">
      {items.map((item) => (
        <div key={item.label} className="grid grid-cols-[minmax(7rem,38%)_1fr] gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words font-medium text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
