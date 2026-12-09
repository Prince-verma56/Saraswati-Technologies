import "server-only"
import { and, asc, eq, inArray } from "drizzle-orm"
import {
  EMPTY_CONFIGURATION,
  type ConfigurationMode,
  type ProductConfiguration,
} from "@/lib/pricing/configuration"
import { getDb } from "../db/client"
import { productDurations, productPriceCombinations, productUserTiers } from "../db/schema"

/**
 * Reads the duration × user grid for products.
 *
 * Only active axes and active, priced cells are returned, so the public site
 * cannot offer a combination that has no published figure. A product whose
 * grid is empty falls back to the configuration it already had.
 */

type CellRow = {
  productSlug: string
  months: number
  users: number
  amount: number
  note: string
}

type AxisRow = { productSlug: string; value: number; label: string }

/**
 * Builds a product's grid from its axes and its priced cells.
 *
 * The axes are read in their own right, NOT derived from the cells. A term the
 * business quotes rather than lists — a six-month option, say — has no priced
 * cell at all, and deriving the axis from the cells would make it invisible.
 * It must appear so the configurator can offer it and route it to sales.
 */
function buildConfiguration(
  durations: AxisRow[],
  tiers: AxisRow[],
  cells: CellRow[],
  mode: ConfigurationMode
): ProductConfiguration {
  return {
    mode,
    durations: durations.map((row) => ({ months: row.value, label: row.label })),
    userTiers: tiers.map((row) => ({ users: row.value, label: row.label })),
    cells: cells.map((row) => ({ months: row.months, users: row.users, amount: row.amount, note: row.note })),
  }
}

const CELL_SELECTION = {
  productSlug: productPriceCombinations.productSlug,
  months: productDurations.months,
  users: productUserTiers.users,
  amount: productPriceCombinations.amount,
  note: productPriceCombinations.note,
}

const ACTIVE_CELL = and(
  eq(productPriceCombinations.active, true),
  eq(productDurations.active, true),
  eq(productUserTiers.active, true)
)

function group<T extends { productSlug: string }>(rows: T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>()
  for (const row of rows) {
    const list = grouped.get(row.productSlug) ?? []
    list.push(row)
    grouped.set(row.productSlug, list)
  }
  return grouped
}

function assemble(
  slugs: Set<string>,
  durations: Map<string, AxisRow[]>,
  tiers: Map<string, AxisRow[]>,
  cells: Map<string, CellRow[]>,
  modes: Record<string, ConfigurationMode>
): Record<string, ProductConfiguration> {
  const result: Record<string, ProductConfiguration> = {}
  for (const slug of slugs) {
    const slugDurations = durations.get(slug) ?? []
    const slugTiers = tiers.get(slug) ?? []
    // A product with no axes at all is not configured by grid.
    if (slugDurations.length === 0 || slugTiers.length === 0) continue
    result[slug] = buildConfiguration(slugDurations, slugTiers, cells.get(slug) ?? [], modes[slug] ?? "matrix")
  }
  return result
}

/** Grids for a set of slugs, keyed by slug. Slugs with no axes are absent. */
export async function readConfigurationsForSlugs(
  slugs: string[],
  modes: Record<string, ConfigurationMode>
): Promise<Record<string, ProductConfiguration>> {
  if (slugs.length === 0) return {}
  const db = getDb()
  const [durations, tiers, cells] = await Promise.all([
    db
      .select({ productSlug: productDurations.productSlug, value: productDurations.months, label: productDurations.label })
      .from(productDurations)
      .where(and(inArray(productDurations.productSlug, slugs), eq(productDurations.active, true)))
      .orderBy(asc(productDurations.position), asc(productDurations.months)),
    db
      .select({ productSlug: productUserTiers.productSlug, value: productUserTiers.users, label: productUserTiers.label })
      .from(productUserTiers)
      .where(and(inArray(productUserTiers.productSlug, slugs), eq(productUserTiers.active, true)))
      .orderBy(asc(productUserTiers.position), asc(productUserTiers.users)),
    db
      .select(CELL_SELECTION)
      .from(productPriceCombinations)
      .innerJoin(productDurations, eq(productDurations.id, productPriceCombinations.durationId))
      .innerJoin(productUserTiers, eq(productUserTiers.id, productPriceCombinations.userTierId))
      .where(and(inArray(productPriceCombinations.productSlug, slugs), ACTIVE_CELL)),
  ])

  return assemble(new Set(slugs), group(durations), group(tiers), group(cells), modes)
}

/** Every grid in the catalogue, for the public pricing map. */
export async function readAllConfigurations(
  modes: Record<string, ConfigurationMode>
): Promise<Record<string, ProductConfiguration>> {
  const db = getDb()
  const [durations, tiers, cells] = await Promise.all([
    db
      .select({ productSlug: productDurations.productSlug, value: productDurations.months, label: productDurations.label })
      .from(productDurations)
      .where(eq(productDurations.active, true))
      .orderBy(asc(productDurations.position), asc(productDurations.months)),
    db
      .select({ productSlug: productUserTiers.productSlug, value: productUserTiers.users, label: productUserTiers.label })
      .from(productUserTiers)
      .where(eq(productUserTiers.active, true))
      .orderBy(asc(productUserTiers.position), asc(productUserTiers.users)),
    db
      .select(CELL_SELECTION)
      .from(productPriceCombinations)
      .innerJoin(productDurations, eq(productDurations.id, productPriceCombinations.durationId))
      .innerJoin(productUserTiers, eq(productUserTiers.id, productPriceCombinations.userTierId))
      .where(ACTIVE_CELL),
  ])

  const slugs = new Set([...durations.map((row) => row.productSlug), ...tiers.map((row) => row.productSlug)])
  return assemble(slugs, group(durations), group(tiers), group(cells), modes)
}

/* ── Administration ──────────────────────────────────────────────────────── */

export interface ConfigurationAdminView {
  durations: { id: string; months: number; label: string; position: number; active: boolean }[]
  userTiers: { id: string; users: number; label: string; position: number; active: boolean }[]
  cells: { durationId: string; userTierId: string; amount: number; note: string; active: boolean }[]
}

/** The full grid, including inactive rows, for the admin editor. */
export async function readConfigurationForAdmin(slug: string): Promise<ConfigurationAdminView> {
  const db = getDb()
  const [durations, tiers, cells] = await Promise.all([
    db.select().from(productDurations).where(eq(productDurations.productSlug, slug)).orderBy(asc(productDurations.position)),
    db.select().from(productUserTiers).where(eq(productUserTiers.productSlug, slug)).orderBy(asc(productUserTiers.position)),
    db.select().from(productPriceCombinations).where(eq(productPriceCombinations.productSlug, slug)),
  ])

  return {
    durations: durations.map((row) => ({ id: row.id, months: row.months, label: row.label, position: row.position, active: row.active })),
    userTiers: tiers.map((row) => ({ id: row.id, users: row.users, label: row.label, position: row.position, active: row.active })),
    cells: cells.map((row) => ({
      durationId: row.durationId,
      userTierId: row.userTierId,
      amount: row.amount,
      note: row.note,
      active: row.active,
    })),
  }
}

export { EMPTY_CONFIGURATION }
