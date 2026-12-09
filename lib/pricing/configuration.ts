/**
 * Product configuration: access duration and user count as two free axes.
 *
 * Client-safe (no database, no Node imports), so the product page and the bag
 * can show a live total while the server re-resolves exactly the same cell
 * before anything is ordered.
 *
 * The one rule that matters: **a combination's price is looked up, never
 * computed.** The business's own figures are not linear — SAP S/4HANA is
 * ₹5,900 for one month and ₹9,440 for two, and fifty users for a month is
 * ₹1,77,000 rather than fifty times the single-user price. A combination with
 * no published cell is unavailable, and the configurator says so instead of
 * multiplying its way to a number nobody agreed.
 */

export const CONFIGURATION_MODES = ["legacy", "matrix", "formula", "flat"] as const
export type ConfigurationMode = (typeof CONFIGURATION_MODES)[number]

export interface ConfigurationDuration {
  months: number
  /** Shown to the customer, e.g. "3 Months". */
  label: string
}

export interface ConfigurationUserTier {
  users: number
  /** Shown to the customer, e.g. "50 Users". */
  label: string
}

/** One published price in the grid. */
export interface ConfigurationCell {
  months: number
  users: number
  /** Whole rupees, exactly as published. */
  amount: number
  /** Qualifier, e.g. "Dedicated server". */
  note: string
}

export interface ProductConfiguration {
  mode: ConfigurationMode
  durations: ConfigurationDuration[]
  userTiers: ConfigurationUserTier[]
  cells: ConfigurationCell[]
}

export const EMPTY_CONFIGURATION: ProductConfiguration = {
  mode: "legacy",
  durations: [],
  userTiers: [],
  cells: [],
}

/** True when the two-axis configurator should be shown for this product. */
export function sellsByMatrix(config: ProductConfiguration | undefined): boolean {
  return Boolean(
    config &&
      config.mode === "matrix" &&
      config.durations.length > 0 &&
      config.userTiers.length > 0 &&
      config.cells.length > 0
  )
}

export function findCell(
  config: ProductConfiguration | undefined,
  months: number,
  users: number
): ConfigurationCell | null {
  if (!config) return null
  return config.cells.find((cell) => cell.months === months && cell.users === users) ?? null
}

/** The durations that are priced for a given user tier (the rest are disabled). */
export function durationsAvailableFor(config: ProductConfiguration, users: number): Set<number> {
  return new Set(config.cells.filter((cell) => cell.users === users).map((cell) => cell.months))
}

/** The user tiers that are priced for a given duration. */
export function userTiersAvailableFor(config: ProductConfiguration, months: number): Set<number> {
  return new Set(config.cells.filter((cell) => cell.months === months).map((cell) => cell.users))
}

/**
 * Where the configurator opens: the cheapest published cell.
 *
 * Deliberately the cheapest rather than the first — it is the figure the card
 * already advertises as "From", so the page a customer lands on agrees with the
 * price that brought them there.
 */
export function defaultSelection(config: ProductConfiguration): { months: number; users: number } | null {
  if (config.cells.length === 0) return null
  const cheapest = config.cells.reduce((best, cell) => (cell.amount < best.amount ? cell : best))
  return { months: cheapest.months, users: cheapest.users }
}

/**
 * Keeps a selection valid when one axis moves.
 *
 * Changing the duration must not silently reset the user count, and the other
 * way round. The axis the customer just moved is honoured; the other one is
 * kept if that combination is published, and otherwise moved to the nearest
 * published value on that axis — never reset to the first option.
 *
 * An option with no published cell at all — a longer term the business quotes
 * rather than lists, say — is still selectable and returned unchanged. Beyond
 * the listed menu the price is a conversation with the sales team, so such a
 * choice must reach the configurator rather than be silently refused.
 */
export function reconcileSelection(
  config: ProductConfiguration,
  next: { months: number; users: number },
  changed: "months" | "users"
): { months: number; users: number } {
  if (findCell(config, next.months, next.users)) return next

  if (changed === "months") {
    const available = [...userTiersAvailableFor(config, next.months)]
    if (available.length === 0) return next
    return { months: next.months, users: nearest(available, next.users) }
  }

  const available = [...durationsAvailableFor(config, next.users)]
  if (available.length === 0) return next
  return { months: nearest(available, next.months), users: next.users }
}

/** The closest published value, preferring the smaller one on a tie. */
function nearest(values: number[], target: number): number {
  return values.reduce((best, value) => {
    const delta = Math.abs(value - target)
    const bestDelta = Math.abs(best - target)
    if (delta < bestDelta) return value
    if (delta === bestDelta) return Math.min(best, value)
    return best
  })
}

/**
 * Reads a legacy fused label — "1 Month · 1 User", "2 Months · 50 Users" — back
 * into the two axes.
 *
 * Bags and orders saved before the axes were separated carry only that string.
 * Rather than making those lines fall back to the old controls forever, they
 * are read into a proper selection on load. A label that does not parse, or
 * whose combination is not published, yields null and the caller falls back to
 * the product's default.
 */
export function parseFusedLabel(label: string | undefined | null): { months: number; users: number } | null {
  if (!label) return null
  const match = /^\s*(\d+)\s+Months?\s*·\s*(\d+)\s+Users?\s*$/.exec(label)
  if (!match) return null
  return { months: Number(match[1]), users: Number(match[2]) }
}

/**
 * The selection a bag line should show: what it stored, else what its old fused
 * label said, else the product's default. Never null for a product that sells
 * by matrix, so such a line always gets the two selectors.
 */
export function resolveSelection(
  config: ProductConfiguration,
  stored: { months: number; users: number } | undefined,
  fusedLabel?: string | null
): { months: number; users: number } | null {
  if (stored && findCell(config, stored.months, stored.users)) return stored
  const parsed = parseFusedLabel(fusedLabel)
  if (parsed && findCell(config, parsed.months, parsed.users)) return parsed
  if (stored) return reconcileSelection(config, stored, "months")
  return defaultSelection(config)
}

/** The lowest published price, for a card's "From" figure. */
export function lowestCellAmount(config: ProductConfiguration | undefined): number | null {
  if (!config || config.cells.length === 0) return null
  return Math.min(...config.cells.map((cell) => cell.amount))
}
