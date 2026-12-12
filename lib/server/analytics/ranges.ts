import "server-only"
import type { DateRange } from "./reports"

/**
 * Date ranges, resolved in the reporting timezone.
 *
 * ## Why this is more than subtracting days
 *
 * Every timestamp is stored in UTC, which is the only sane way to store one.
 * But "today" is a question about a place: at 02:00 in Kolkata it is still
 * yesterday in UTC, so a naive `new Date()` boundary puts five and a half
 * hours of every morning into the wrong day — and a daily chart quietly
 * misreports every bar.
 *
 * So boundaries are computed by asking what the wall clock reads in the
 * reporting zone, then converting that back to the UTC instant the database
 * is queried with.
 */

// The list itself lives in a client-safe module so the filter buttons and
// these resolvers cannot drift apart.
export { RANGE_OPTIONS, isRangeKey, type RangeKey } from "./range-options"
import { RANGE_OPTIONS, type RangeKey } from "./range-options"

/** The parts of a wall-clock time in a given zone, for an instant. */
function partsIn(zone: string, instant: Date): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const [year, month, day] = formatter.format(instant).split("-").map(Number)
  return { year: year!, month: month!, day: day! }
}

/**
 * The UTC instant at which a given wall-clock midnight occurs in a zone.
 *
 * Found by trying the naive guess and correcting by the offset it implies.
 * Two passes settle it, including across a daylight-saving change — which
 * India does not observe, but the zone is configurable and somebody will
 * eventually set it to one that does.
 */
function zonedStartOfDay(zone: string, year: number, month: number, day: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0))
  for (let pass = 0; pass < 2; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(guess)
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
    const asUtc = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour") % 24, read("minute"), read("second"))
    const offset = asUtc - guess.getTime()
    guess.setTime(Date.UTC(year, month - 1, day, 0, 0, 0) - offset)
  }
  return guess
}

function addDays(zone: string, from: Date, days: number): Date {
  const parts = partsIn(zone, from)
  return zonedStartOfDay(zone, parts.year, parts.month, parts.day + days)
}

export function resolveRange(key: RangeKey, zone: string, now = new Date()): DateRange {
  const today = partsIn(zone, now)
  const startOfToday = zonedStartOfDay(zone, today.year, today.month, today.day)
  const startOfTomorrow = addDays(zone, startOfToday, 1)
  const label = RANGE_OPTIONS.find((option) => option.key === key)?.label ?? "Last 30 days"

  switch (key) {
    case "all":
      // From before this application existed to the end of today, so nothing
      // recorded can fall outside it.
      return { from: new Date(0), to: startOfTomorrow, label }
    case "today":
      return { from: startOfToday, to: startOfTomorrow, label }
    case "yesterday":
      return { from: addDays(zone, startOfToday, -1), to: startOfToday, label }
    case "7d":
      return { from: addDays(zone, startOfToday, -6), to: startOfTomorrow, label }
    case "90d":
      return { from: addDays(zone, startOfToday, -89), to: startOfTomorrow, label }
    case "month":
      return { from: zonedStartOfDay(zone, today.year, today.month, 1), to: startOfTomorrow, label }
    case "previous-month": {
      const firstOfThis = zonedStartOfDay(zone, today.year, today.month, 1)
      const previous = partsIn(zone, addDays(zone, firstOfThis, -1))
      return { from: zonedStartOfDay(zone, previous.year, previous.month, 1), to: firstOfThis, label }
    }
    case "30d":
    default:
      return { from: addDays(zone, startOfToday, -29), to: startOfTomorrow, label }
  }
}

/**
 * The equivalent window immediately before this one, for comparison.
 *
 * Same length, ending where this one starts — so "last 30 days" compares
 * against the 30 before it rather than against a calendar month of a
 * different length.
 */
export function previousRange(range: DateRange): DateRange {
  const span = range.to.getTime() - range.from.getTime()
  return {
    from: new Date(range.from.getTime() - span),
    to: new Date(range.from.getTime()),
    label: "Previous period",
  }
}

/**
 * Growth between two periods.
 *
 * Returns null when the previous period had nothing, rather than the infinity
 * or the cheerful "+100%" that a naive division produces. Going from zero to
 * five is not a percentage increase; it is "no data to compare", and saying so
 * is more useful than a number that means nothing.
 */
export function growth(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Number((((current - previous) / previous) * 100).toFixed(1))
}
