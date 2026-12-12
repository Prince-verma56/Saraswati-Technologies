"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Charts for the analytics dashboard.
 *
 * Hand-built SVG rather than a charting library: the four forms needed here
 * are a line, a horizontal bar, a funnel and a share bar, and a dependency
 * that ships a renderer, a layout engine and a theme system to draw them
 * would be larger than the pages that use it.
 *
 * ## The palette is validated, not chosen
 *
 * `#1559d6 · #c2410c · #0f7a4a` was checked with the colour validator rather
 * than picked by eye. The obvious choice from the admin tokens — blue and
 * violet — fails outright: ΔE 0.7 under deuteranopia, which is to say most
 * red-green colourblind readers would see one series. These three clear the
 * lightness band, the chroma floor, CVD separation (worst adjacent ΔE 8.3)
 * and contrast against white.
 *
 * Colour never carries meaning alone: every series is also named at its end,
 * and every chart has a table underneath it.
 */

export const SERIES_COLORS = ["#1559d6", "#c2410c", "#0f7a4a"] as const

const GRID = "#e4e9f2"
const AXIS_TEXT = "#8f9ab0"

export interface SeriesPoint {
  label: string
  values: number[]
}

function niceCeiling(max: number): number {
  if (max <= 5) return 5
  const magnitude = 10 ** Math.floor(Math.log10(max))
  return Math.ceil(max / magnitude) * magnitude
}

/**
 * Change over time: one axis, every series in the same unit.
 *
 * Never two y-scales. Visitors, sessions and page views are all counts, so
 * they share one axis honestly; a measure in different units would be a
 * second chart, not a second axis.
 */
export function TrafficChart({
  points,
  series,
  className,
}: {
  points: SeriesPoint[]
  series: string[]
  className?: string
}) {
  const [hover, setHover] = React.useState<number | null>(null)

  if (points.length === 0) {
    return (
      <div className={cn("flex h-64 items-center justify-center rounded-xl border border-[#edf1f7] bg-[#fbfcfe]", className)}>
        <p className="text-[13px] text-muted-foreground">No traffic recorded in this period yet.</p>
      </div>
    )
  }

  const width = 760
  const height = 260
  const pad = { top: 16, right: 76, bottom: 28, left: 44 }
  const plotWidth = width - pad.left - pad.right
  const plotHeight = height - pad.top - pad.bottom

  const max = niceCeiling(Math.max(1, ...points.flatMap((point) => point.values)))
  const stepX = points.length > 1 ? plotWidth / (points.length - 1) : 0
  const x = (index: number) => pad.left + index * stepX
  const y = (value: number) => pad.top + plotHeight - (value / max) * plotHeight

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => Math.round(max * fraction))

  return (
    <div className={cn("relative", className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Traffic over time: ${series.join(", ")}`}
        onMouseLeave={() => setHover(null)}
      >
        {/* Recessive grid: present enough to read a value against, quiet
            enough that the data is what you see. */}
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke={GRID} strokeWidth={1} />
            <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={10.5} fill={AXIS_TEXT}>
              {tick}
            </text>
          </g>
        ))}

        {series.map((name, seriesIndex) => {
          const path = points
            .map((point, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.values[seriesIndex] ?? 0)}`)
            .join(" ")
          const last = points[points.length - 1]
          return (
            <g key={name}>
              <path d={path} fill="none" stroke={SERIES_COLORS[seriesIndex % SERIES_COLORS.length]} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              {/* Named at the end, so identity never rests on colour alone. */}
              <text
                x={width - pad.right + 8}
                y={y(last?.values[seriesIndex] ?? 0) + 3.5}
                fontSize={10.5}
                fontWeight={600}
                fill={SERIES_COLORS[seriesIndex % SERIES_COLORS.length]}
              >
                {name}
              </text>
              {points.map((point, index) => (
                <circle
                  key={`${name}-${point.label}`}
                  cx={x(index)}
                  cy={y(point.values[seriesIndex] ?? 0)}
                  r={hover === index ? 4.5 : 0}
                  fill={SERIES_COLORS[seriesIndex % SERIES_COLORS.length]}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              ))}
            </g>
          )
        })}

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + plotHeight} stroke="#9aa6bd" strokeWidth={1} strokeDasharray="3 3" />
        )}

        {/* Hit targets wider than the marks, so hovering is easy. */}
        {points.map((point, index) => (
          <rect
            key={point.label}
            x={x(index) - stepX / 2}
            y={pad.top}
            width={Math.max(stepX, 12)}
            height={plotHeight}
            fill="transparent"
            onMouseEnter={() => setHover(index)}
          />
        ))}

        {points.map((point, index) =>
          // Enough labels to read the axis, never one per point.
          index % Math.ceil(points.length / 7) === 0 ? (
            <text key={point.label} x={x(index)} y={height - 8} textAnchor="middle" fontSize={10.5} fill={AXIS_TEXT}>
              {point.label.slice(5)}
            </text>
          ) : null
        )}
      </svg>

      {hover !== null && points[hover] && (
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-[#e4e9f2] bg-white px-3 py-2 text-[11.5px] shadow-[0_8px_20px_-10px_rgba(17,26,58,0.3)]">
          <p className="font-semibold text-ink">{points[hover].label}</p>
          {series.map((name, index) => (
            <p key={name} className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: SERIES_COLORS[index % SERIES_COLORS.length] }} />
              {name}: <span className="font-semibold tabular-nums text-ink">{points[hover]!.values[index] ?? 0}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Magnitude by identity: a horizontal bar per row, sorted.
 *
 * Horizontal because the labels are words — a section id or a page path — and
 * rotating them to fit under vertical bars makes them unreadable.
 */
/**
 * How a value is written out.
 *
 * A name rather than a formatter function: this is a client component, and a
 * function cannot cross the server/client boundary — React refuses to
 * serialise one. Passing the *kind* of value and formatting it here keeps the
 * props serialisable, which is the actual constraint.
 */
export type RankUnit = "duration" | "count"

function formatRankValue(value: number, unit: RankUnit): string {
  if (unit === "count") return value.toLocaleString()
  if (value <= 0) return "—"
  const seconds = Math.round(value / 1000)
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export function RankBars({
  rows,
  unit,
  className,
}: {
  rows: { id: string; label: string; value: number; caption?: string }[]
  unit: RankUnit
  className?: string
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-[#edf1f7] bg-[#fbfcfe] px-4 py-8 text-center text-[13px] text-muted-foreground">
        Nothing recorded in this period yet.
      </p>
    )
  }

  const max = Math.max(...rows.map((row) => row.value), 1)

  return (
    <ol className={cn("space-y-2.5", className)}>
      {rows.map((row, index) => (
        <li key={row.id} className="group">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-[13px] font-medium text-ink">
              <span className="mr-2 text-[11px] tabular-nums text-muted-foreground">{index + 1}</span>
              {row.label}
            </p>
            <p className="shrink-0 text-[12.5px] font-semibold tabular-nums text-ink">{formatRankValue(row.value, unit)}</p>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#eef2f8]">
            {/* 4px rounded data-end, anchored to the baseline. */}
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${Math.max(2, (row.value / max) * 100)}%`, backgroundColor: SERIES_COLORS[0] }}
            />
          </div>
          {row.caption && <p className="mt-1 text-[11px] text-muted-foreground">{row.caption}</p>}
        </li>
      ))}
    </ol>
  )
}

/**
 * The funnel: each stage as a share of the first, with the drop named.
 *
 * Not a tapering trapezoid. A shape that narrows along two edges encodes the
 * same number twice and makes a 10% drop look like 20%; a bar's length is
 * read once and read correctly.
 */
export function FunnelChart({
  stages,
  className,
}: {
  stages: { key: string; label: string; sessions: number; conversionFromPrevious: number; dropOff: number }[]
  className?: string
}) {
  const first = stages[0]?.sessions ?? 0

  if (first === 0) {
    return (
      <p className="rounded-xl border border-[#edf1f7] bg-[#fbfcfe] px-4 py-8 text-center text-[13px] text-muted-foreground">
        No product views recorded in this period, so there is no funnel to show yet.
      </p>
    )
  }

  return (
    <ol className={cn("space-y-3", className)}>
      {stages.map((stage, index) => {
        const share = first > 0 ? (stage.sessions / first) * 100 : 0
        return (
          <li key={stage.key}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] font-medium text-ink">{stage.label}</p>
              <p className="shrink-0 text-[12.5px] tabular-nums text-muted-foreground">
                <span className="font-bold text-ink">{stage.sessions}</span>{" "}
                {stage.sessions === 1 ? "session" : "sessions"}
                {index > 0 && <span className="ml-2">· {stage.conversionFromPrevious}% of previous</span>}
              </p>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#eef2f8]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(1.5, share)}%`,
                  backgroundColor: index === stages.length - 1 ? SERIES_COLORS[2] : SERIES_COLORS[0],
                }}
              />
            </div>
            {index > 0 && stage.dropOff > 0 && (
              <p className="mt-1 text-[11px] text-[#9a5b00]">
                {stage.dropOff} {stage.dropOff === 1 ? "session" : "sessions"} did not continue from the previous step
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}
