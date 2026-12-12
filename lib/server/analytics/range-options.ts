/**
 * The range choices, client-safe.
 *
 * Split from `ranges.ts` because that module is `server-only` — it reaches
 * the database's timezone handling — while the filter buttons are a client
 * component. Sharing the list from here keeps the labels in one place rather
 * than having the server and the browser each keep their own copy to drift.
 */

export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "90d" | "month" | "previous-month" | "all"

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "month", label: "This month" },
  { key: "previous-month", label: "Last month" },
  // Everything ever recorded. Useful while testing, and the honest answer to
  // "has this ever happened?" when a narrower window reads zero.
  { key: "all", label: "All time" },
]

export function isRangeKey(value: string | undefined): value is RangeKey {
  return RANGE_OPTIONS.some((option) => option.key === value)
}
