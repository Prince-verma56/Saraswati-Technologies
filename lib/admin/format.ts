/** Admin date formatting in the company's timezone (IST). Shared server/client. */
const TIME_ZONE = "Asia/Kolkata"

const dateTime = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
const dateOnly = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric" })

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—"
  return dateTime.format(typeof value === "string" ? new Date(value) : value)
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—"
  const date = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value) : value
  return dateOnly.format(date)
}

/** "3 minutes ago" style, relative to `now` (pass a fixed now on the server for stable output). */
export function formatRelative(value: string | Date | null | undefined, now: Date = new Date()): string {
  if (!value) return "Never"
  const date = typeof value === "string" ? new Date(value) : value
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000)
  const abs = Math.abs(seconds)
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, "second"],
    [3600, "minute"],
    [86_400, "hour"],
    [604_800, "day"],
    [2_629_800, "week"],
    [31_557_600, "month"],
  ]
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
  if (abs < 45) return "just now"
  for (const [limit, unit] of units) {
    if (abs < limit) {
      const divisor = unit === "second" ? 1 : unit === "minute" ? 60 : unit === "hour" ? 3600 : unit === "day" ? 86_400 : unit === "week" ? 604_800 : 2_629_800
      return format.format(-Math.round(seconds / divisor), unit)
    }
  }
  return format.format(-Math.round(seconds / 31_557_600), "year")
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-IN")} ${count === 1 ? singular : plural}`
}

/** Parses list pagination params defensively. */
export function parsePaging(params: Record<string, string | string[] | undefined>, defaultSize = 20) {
  const one = (key: string) => (Array.isArray(params[key]) ? params[key]?.[0] : params[key]) as string | undefined
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one("page") ?? "1", 10) || 1))
  const sizeRaw = Number.parseInt(one("size") ?? String(defaultSize), 10)
  const pageSize = [10, 20, 50].includes(sizeRaw) ? sizeRaw : defaultSize
  return { page, pageSize, q: one("q")?.trim().slice(0, 120) || undefined, status: one("status"), sort: one("sort"), one }
}
