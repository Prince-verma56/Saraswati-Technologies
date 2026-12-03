import Link from "next/link"
import { ChevronRight, ShieldAlert } from "lucide-react"
import type * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Shared admin surface styles: one place to tune the control-centre look.
 * `surface` is the standard white Bento widget; `surfaceDark` is the navy
 * contrast widget used sparingly (one per screen at most) as a visual anchor.
 */
export const surface = "rounded-2xl border border-[#e4e9f2] bg-white shadow-[0_1px_2px_rgba(17,26,58,0.04),0_10px_28px_-24px_rgba(17,26,58,0.1)]"
export const surfaceDark =
  "rounded-2xl border border-[#1b2d6b] bg-[linear-gradient(145deg,#0d1d52_0%,#122566_58%,#1a2c74_100%)] text-white shadow-[0_18px_44px_-24px_rgba(13,29,82,0.55)]"

/** Tiny uppercase eyebrow used to label groups of widgets or table sections. */
export function SectionLabel({ children, className, as: Tag = "h2", id }: { children: React.ReactNode; className?: string; as?: "h2" | "h3" | "p"; id?: string }) {
  return (
    <Tag id={id} className={cn("text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#8f9ab0]", className)}>
      {children}
    </Tag>
  )
}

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
    <div className="mb-6 flex flex-col gap-4 sm:mb-7 lg:flex-row lg:items-end lg:justify-between">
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
        <h1 className="font-[family-name:var(--font-display)] text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[1.75rem]">{title}</h1>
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
  tone = "light",
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
  /** `dark` renders the navy contrast widget; use at most once per screen. */
  tone?: "light" | "dark"
}) {
  const dark = tone === "dark"
  return (
    <section className={cn(dark ? surfaceDark : surface, "overflow-hidden", className)}>
      {(title || actions) && (
        <header className={cn("flex items-start justify-between gap-3 px-5 py-4", dark ? "border-b border-white/10" : "border-b border-[#edf1f7]")}>
          <div className="min-w-0">
            {title && <h2 className={cn("text-[15px] font-semibold tracking-[-0.01em]", dark ? "text-white" : "text-ink")}>{title}</h2>}
            {description && <p className={cn("mt-0.5 text-[13px] leading-relaxed", dark ? "text-white/65" : "text-muted-foreground")}>{description}</p>}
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
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(140deg,#eef3ff,#f3eeff)] text-primary ring-1 ring-inset ring-[#e2e9ff]">{icon}</div>}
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

const METRIC_ACCENTS = {
  blue: { chip: "bg-[#e9f1ff] text-[#1559d6]", bar: "from-[#176bff]" },
  violet: { chip: "bg-[#f1edff] text-[#5b3fd6]", bar: "from-[#7356f5]" },
  green: { chip: "bg-[#e8f8f0] text-[#0f7a4a]", bar: "from-[#14a06a]" },
  amber: { chip: "bg-[#fff6e6] text-[#9a5b00]", bar: "from-[#e59b0c]" },
} as const

/**
 * KPI card. The value is always a real database figure — never an estimate —
 * and the optional icon chip gives each metric a stable identity colour.
 */
export function Metric({
  label,
  value,
  hint,
  href,
  tone = "blue",
  icon,
  className,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  href?: string
  tone?: keyof typeof METRIC_ACCENTS
  icon?: React.ReactNode
  className?: string
}) {
  const accent = METRIC_ACCENTS[tone]
  const body = (
    <div
      className={cn(
        surface,
        "group relative flex h-full flex-col overflow-hidden p-4 transition-[border-color,box-shadow,transform] duration-200 sm:p-5",
        href && "hover:-translate-y-px hover:border-primary/35 hover:shadow-[0_14px_30px_-18px_rgba(16,43,117,0.3)] motion-reduce:hover:translate-y-0",
        className
      )}
    >
      <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r to-transparent opacity-70", accent.bar)} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-medium text-muted-foreground">{label}</p>
        {icon && <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg [&>svg]:size-4", accent.chip)}>{icon}</span>}
      </div>
      <p className="mt-auto pt-3 font-[family-name:var(--font-display)] text-[2rem] font-bold leading-none tracking-[-0.03em] text-ink">{value}</p>
      {hint && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
  return href ? (
    <Link href={href} className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      {body}
    </Link>
  ) : (
    body
  )
}

/** Initials avatar for people (enquirers, administrators) in lists. */
export function InitialsAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
  // A stable tint per name keeps rows scannable without implying any status.
  const tints = ["bg-[#e9f1ff] text-[#1559d6]", "bg-[#f1edff] text-[#5b3fd6]", "bg-[#e8f8f0] text-[#0f7a4a]", "bg-[#fff2e2] text-[#9a5b00]", "bg-[#e8f4fb] text-[#0b6796]"]
  const tint = tints[(name.charCodeAt(0) + name.length) % tints.length]
  return (
    <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold", tint, className)}>
      {initials}
    </span>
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
