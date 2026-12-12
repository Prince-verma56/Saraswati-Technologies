import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { surface } from "@/components/admin/ui/primitives"
import { cn } from "@/lib/utils"

/**
 * The analytics module's visual vocabulary.
 *
 * Deliberately built from the admin dashboard's own devices rather than a new
 * set: the conic-gradient donut, the bar sparkline, the display-weight
 * numeral, the circular corner link. Analytics should read as another room in
 * the same building, not a different building.
 *
 * ## The palette is validated
 *
 * `#1559d6 · #c2410c · #0f7a4a · #7356f5 · #9a5b00` clears the lightness band,
 * the chroma floor, colour-vision separation (worst adjacent pair ΔE 8.3) and
 * contrast against white. The violet is the dashboard's own. Every chart here
 * also labels its slices, so colour never carries meaning by itself.
 */

export const SLICE_COLORS = ["#1559d6", "#c2410c", "#0f7a4a", "#7356f5", "#9a5b00"] as const
const EMPTY_RING = "#e4eaf4"

/** Numbers wear the display face, as they do on the dashboard. */
export function Figure({ value, suffix, className }: { value: string | number; suffix?: string; className?: string }) {
  return (
    <p
      className={cn(
        "font-[family-name:var(--font-display)] text-[2.25rem] font-bold leading-none tracking-[-0.03em] text-ink",
        className
      )}
    >
      {value}
      {suffix && (
        <span className="ml-2 align-middle text-[12.5px] font-medium tracking-normal text-muted-foreground">
          {suffix}
        </span>
      )}
    </p>
  )
}

/**
 * A headline measure.
 *
 * The comparison is part of the number, not an ornament: a figure with
 * nothing to compare it against is the thing an owner cannot act on. When
 * there is no earlier period it says so, rather than inventing a percentage.
 */
export function StatCard({
  label,
  value,
  suffix,
  delta,
  hint,
  spark,
  href,
  linkLabel,
  className,
}: {
  label: string
  value: string | number
  suffix?: string
  /** Percentage change, or null when the previous period held nothing. */
  delta?: number | null
  hint?: string
  spark?: number[]
  href?: string
  linkLabel?: string
  className?: string
}) {
  return (
    <div className={cn(surface, "flex flex-col rounded-[1.5rem] p-5", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold text-ink">{label}</p>
        {href && (
          <Link
            href={href}
            aria-label={linkLabel ?? label}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#e3e8f2] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <ArrowUpRight className="size-4" />
          </Link>
        )}
      </div>

      <div className="mt-2">
        <Figure value={value} suffix={suffix} />
      </div>

      {delta !== undefined && (
        <p className="mt-2 text-[12px] font-medium">
          {delta === null ? (
            <span className="text-muted-foreground">No earlier period to compare</span>
          ) : (
            <span className={delta >= 0 ? "text-[#0f7a4a]" : "text-[#c0183b]"}>
              {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% on the period before
            </span>
          )}
        </p>
      )}

      {spark && spark.length > 1 && <Sparkbars values={spark} className="mt-auto pt-4" ariaLabel={`${label} by day`} />}

      {hint && <p className={cn("text-[12px] leading-relaxed text-muted-foreground", spark ? "mt-2" : "mt-auto pt-3")}>{hint}</p>}
    </div>
  )
}

/**
 * The dashboard's bar sparkline: the busiest column carries the accent and its
 * figure, the rest recede. One label beats a number on every bar.
 */
export function Sparkbars({
  values,
  className,
  ariaLabel,
}: {
  values: number[]
  className?: string
  ariaLabel: string
}) {
  const max = Math.max(...values, 1)
  const peak = values.indexOf(Math.max(...values))
  const total = values.reduce((sum, value) => sum + value, 0)

  if (total === 0) {
    return <p className={cn("text-[12px] leading-relaxed text-muted-foreground", className)}>Nothing recorded yet.</p>
  }

  return (
    <div className={cn("flex items-end gap-1", className)} role="img" aria-label={`${ariaLabel}: ${values.join(", ")}`}>
      {values.map((value, index) => (
        <div key={index} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          {index === peak && value > 0 && (
            <span className="rounded-full bg-[#0d1d52] px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-white">
              {value}
            </span>
          )}
          <div
            className={cn("w-full rounded-full", index === peak && value > 0 ? "bg-primary" : "bg-[#dfe7f4]")}
            style={{ height: `${Math.max(6, (value / max) * 56)}px` }}
          />
        </div>
      ))}
    </div>
  )
}

export interface Slice {
  key: string
  label: string
  value: number
}

/**
 * A share, as the dashboard draws one: a conic ring with the total in the
 * middle and a named legend beside it.
 *
 * Capped at five slices with the remainder folded into "Other", because a
 * ring sliced finer than that is decoration — nobody reads a 3% wedge, and
 * the sixth colour would be a generated hue rather than a chosen one.
 */
export function ShareDonut({
  slices,
  total,
  unit,
  emptyMessage = "Nothing recorded in this period.",
  className,
}: {
  slices: Slice[]
  total: number
  unit: string
  emptyMessage?: string
  className?: string
}) {
  const ranked = [...slices].filter((slice) => slice.value > 0).sort((a, b) => b.value - a.value)
  const shown = ranked.slice(0, SLICE_COLORS.length - 1)
  const rest = ranked.slice(SLICE_COLORS.length - 1)
  const folded =
    rest.length > 0
      ? [...shown, { key: "other", label: "Other", value: rest.reduce((sum, slice) => sum + slice.value, 0) }]
      : shown

  if (total === 0 || folded.length === 0) {
    return (
      <div className={cn("flex min-h-[9rem] items-center justify-center", className)}>
        <p className="max-w-[18rem] text-center text-[12.5px] leading-relaxed text-muted-foreground">{emptyMessage}</p>
      </div>
    )
  }

  // Cumulative offsets built by a plain loop rather than by mutating a
  // captured variable inside `map`, which the React compiler rejects — and
  // rightly: a closure that depends on call order is a bug waiting for a
  // reordering.
  const stops: string[] = []
  let covered = 0
  for (let index = 0; index < folded.length; index += 1) {
    const slice = folded[index]!
    const from = (covered / total) * 100
    covered += slice.value
    const to = (covered / total) * 100
    stops.push(`${SLICE_COLORS[index % SLICE_COLORS.length]} ${from}% ${to}%`)
  }
  const cursor = covered

  return (
    <div className={cn("flex flex-wrap items-center gap-5", className)}>
      <div
        className="relative flex size-28 shrink-0 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(${stops.join(", ")}, ${EMPTY_RING} ${(cursor / total) * 100}% 100%)` }}
        role="img"
        aria-label={folded.map((slice) => `${slice.label}: ${slice.value}`).join(", ")}
      >
        <div className="flex size-[5.4rem] flex-col items-center justify-center rounded-full bg-white">
          <span className="font-[family-name:var(--font-display)] text-[1.6rem] font-bold leading-none tracking-[-0.03em] text-ink">
            {total}
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">{unit}</span>
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-2 text-[12.5px]">
        {folded.map((slice, index) => (
          <li key={slice.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }}
            />
            <span className="font-semibold tabular-nums text-ink">{slice.value}</span>
            <span className="min-w-0 truncate text-muted-foreground">{slice.label}</span>
            <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">
              {Math.round((slice.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * A ranked list where the name leads and the identifier does not appear.
 *
 * The brief for this module is that an owner should never have to read an
 * internal id to understand a report. The id is still what the row is keyed
 * on; it just has no business being the thing you see first.
 */
export function RankedList({
  rows,
  emptyMessage,
  className,
}: {
  rows: { id: string; name: string; value: string; share: number; meta?: string }[]
  emptyMessage: string
  className?: string
}) {
  if (rows.length === 0) {
    return (
      <p className={cn("py-8 text-center text-[12.5px] leading-relaxed text-muted-foreground", className)}>
        {emptyMessage}
      </p>
    )
  }

  return (
    <ol className={cn("space-y-3", className)}>
      {rows.map((row, index) => (
        <li key={row.id}>
          <div className="flex items-baseline gap-2.5">
            {/* A rank is a genuine ordering, which is the only case where a
                numbered marker carries information rather than decorating. */}
            <span className="w-4 shrink-0 text-[11.5px] font-semibold tabular-nums text-muted-foreground">
              {index + 1}
            </span>
            <p className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">{row.name}</p>
            <p className="shrink-0 text-[13px] font-bold tabular-nums text-ink">{row.value}</p>
          </div>
          <div className="mt-1.5 ml-[1.625rem] h-1.5 overflow-hidden rounded-full bg-[#eef2f8]">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${Math.max(3, row.share)}%` }}
            />
          </div>
          {row.meta && <p className="ml-[1.625rem] mt-1 truncate text-[11.5px] text-muted-foreground">{row.meta}</p>}
        </li>
      ))}
    </ol>
  )
}
