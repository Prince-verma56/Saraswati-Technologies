import "server-only"
import { and, asc, eq, sql } from "drizzle-orm"
import type { CouponData } from "@/lib/admin/validation/coupon"
import { isoToday } from "@/lib/pricing/format"
import type { AppliedCoupon } from "@/lib/pricing/subscription"
import { recordAudit } from "../audit"
import { getDb, type Executor } from "../db/client"
import { coupons } from "../db/schema"
import { ActionError } from "../errors"
import type { AdminContext } from "../auth/guards"

type CouponRow = typeof coupons.$inferSelect

export interface CouponListItem extends CouponData {
  id: string
  redeemedCount: number
  updatedAt: string
  /** Derived for the list badge; the database stays the source of truth. */
  state: "active" | "scheduled" | "expired" | "exhausted" | "inactive"
}

function stateOf(row: CouponRow, today: string): CouponListItem["state"] {
  if (!row.active) return "inactive"
  if (row.startsOn && today < row.startsOn) return "scheduled"
  if (row.expiresOn && today > row.expiresOn) return "expired"
  if (row.maxRedemptions !== null && row.redeemedCount >= row.maxRedemptions) return "exhausted"
  return "active"
}

function toData(row: CouponRow): CouponData {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    discountType: row.discountType as CouponData["discountType"],
    discountValue: row.discountValue,
    startsOn: row.startsOn,
    expiresOn: row.expiresOn,
    productSlugs: row.productSlugs,
    durationMonths: row.durationMonths,
    minSubtotal: row.minSubtotal,
    maxRedemptions: row.maxRedemptions,
    stackable: row.stackable,
    active: row.active,
    notes: row.notes,
  }
}

function columns(data: CouponData) {
  return {
    code: data.code,
    description: data.description,
    discountType: data.discountType,
    discountValue: data.discountValue,
    startsOn: data.startsOn,
    expiresOn: data.expiresOn,
    productSlugs: data.productSlugs,
    durationMonths: data.durationMonths,
    minSubtotal: data.minSubtotal,
    maxRedemptions: data.maxRedemptions,
    stackable: data.stackable,
    active: data.active,
    notes: data.notes,
  }
}

/* ── Administration ──────────────────────────────────────────────────────── */

export async function listCoupons(): Promise<CouponListItem[]> {
  const rows = await getDb().select().from(coupons).orderBy(asc(coupons.code))
  const today = isoToday()
  return rows.map((row) => ({ ...toData(row), id: row.id, redeemedCount: row.redeemedCount, updatedAt: row.updatedAt.toISOString(), state: stateOf(row, today) }))
}

export async function getCoupon(id: string): Promise<CouponData | null> {
  const [row] = await getDb().select().from(coupons).where(eq(coupons.id, id))
  return row ? toData(row) : null
}

export async function saveCoupon(admin: AdminContext, data: CouponData): Promise<{ id: string }> {
  const db = getDb()
  const next = columns(data)

  const [clash] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, data.code))
  if (clash && clash.id !== data.id) {
    throw new ActionError("conflict", "That coupon code is already in use.", { code: ["Another coupon already uses this code."] })
  }

  if (data.id) {
    const [row] = await db
      .update(coupons)
      .set({ ...next, updatedById: admin.user.id, updatedAt: new Date() })
      .where(eq(coupons.id, data.id))
      .returning({ id: coupons.id })
    if (!row) throw new ActionError("not_found", "That coupon no longer exists.")
    await recordAudit(db, {
      actor: admin.actor,
      action: "coupon.updated",
      entityType: "coupon",
      entityId: row.id,
      summary: `Coupon ${data.code} updated (${describe(data)}${data.active ? "" : ", inactive"})`,
      metadata: { code: data.code, discountType: data.discountType, discountValue: data.discountValue, active: data.active, stackable: data.stackable },
    })
    return { id: row.id }
  }

  const [row] = await db
    .insert(coupons)
    .values({ ...next, createdById: admin.user.id, updatedById: admin.user.id })
    .returning({ id: coupons.id })
  await recordAudit(db, {
    actor: admin.actor,
    action: "coupon.created",
    entityType: "coupon",
    entityId: row.id,
    summary: `Coupon ${data.code} created (${describe(data)})`,
    metadata: { code: data.code, discountType: data.discountType, discountValue: data.discountValue, active: data.active, stackable: data.stackable },
  })
  return { id: row.id }
}

export async function deleteCoupon(admin: AdminContext, id: string): Promise<void> {
  const db = getDb()
  const [row] = await db.delete(coupons).where(eq(coupons.id, id)).returning({ code: coupons.code, redeemed: coupons.redeemedCount })
  if (!row) throw new ActionError("not_found", "That coupon no longer exists.")
  await recordAudit(db, {
    actor: admin.actor,
    action: "coupon.deleted",
    entityType: "coupon",
    entityId: id,
    summary: `Coupon ${row.code} deleted after ${row.redeemed} redemption(s)`,
    metadata: { code: row.code, redeemedCount: row.redeemed },
  })
}

function describe(data: CouponData): string {
  const value = data.discountType === "percent" ? `${data.discountValue}%` : `₹${data.discountValue.toLocaleString("en-IN")}`
  return `${value} off${data.stackable ? ", stackable" : ""}`
}

/* ── Public validation ───────────────────────────────────────────────────── */

export type CouponRejection =
  | "unknown"
  | "inactive"
  | "not_started"
  | "expired"
  | "exhausted"
  | "product"
  | "duration"
  | "minimum"

export const COUPON_REJECTION_MESSAGES: Record<CouponRejection, string> = {
  unknown: "We do not recognise that coupon code.",
  inactive: "That coupon is no longer available.",
  not_started: "That coupon is not valid yet.",
  expired: "That coupon has expired.",
  exhausted: "That coupon has reached its redemption limit.",
  product: "That coupon does not apply to this product.",
  duration: "That coupon does not apply to the subscription length you chose.",
  minimum: "Your order is below this coupon's minimum amount.",
}

export type CouponCheck = { ok: true; coupon: AppliedCoupon } | { ok: false; reason: CouponRejection }

/**
 * Validates a code against the stored record. Everything the discount depends
 * on is re-read here; the browser supplies only the code and what it is being
 * applied to. A rejected code returns a reason, never a partial discount.
 */
export async function validateCoupon(input: {
  code: string
  productSlug: string
  months: number
  subtotal: number
  today?: string
}): Promise<CouponCheck> {
  const today = input.today ?? isoToday()
  const [row] = await getDb().select().from(coupons).where(eq(coupons.code, input.code.trim().toUpperCase()))
  if (!row) return { ok: false, reason: "unknown" }
  if (!row.active) return { ok: false, reason: "inactive" }
  if (row.startsOn && today < row.startsOn) return { ok: false, reason: "not_started" }
  if (row.expiresOn && today > row.expiresOn) return { ok: false, reason: "expired" }
  if (row.maxRedemptions !== null && row.redeemedCount >= row.maxRedemptions) return { ok: false, reason: "exhausted" }
  if (row.productSlugs.length > 0 && !row.productSlugs.includes(input.productSlug)) return { ok: false, reason: "product" }
  if (row.durationMonths.length > 0 && !row.durationMonths.includes(input.months)) return { ok: false, reason: "duration" }
  if (row.minSubtotal !== null && input.subtotal < row.minSubtotal) return { ok: false, reason: "minimum" }

  return {
    ok: true,
    coupon: {
      code: row.code,
      discountType: row.discountType as AppliedCoupon["discountType"],
      discountValue: row.discountValue,
      stackable: row.stackable,
      description: row.description,
    },
  }
}

/**
 * Advances the redemption counter when a request carrying the code is stored.
 * Guarded by the limit in SQL, so two requests arriving together can never take
 * the same last redemption.
 */
export async function recordCouponRedemption(executor: Executor, code: string): Promise<boolean> {
  const rows = await executor
    .update(coupons)
    .set({ redeemedCount: sql`${coupons.redeemedCount} + 1` })
    .where(
      and(
        eq(coupons.code, code.trim().toUpperCase()),
        eq(coupons.active, true),
        sql`(${coupons.maxRedemptions} IS NULL OR ${coupons.redeemedCount} < ${coupons.maxRedemptions})`
      )
    )
    .returning({ id: coupons.id })
  return rows.length > 0
}
