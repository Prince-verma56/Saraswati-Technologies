"use server"

import { couponIdSchema, couponInputSchema } from "@/lib/admin/validation/coupon"
import { adminAction } from "@/lib/server/auth/guards"
import { deleteCoupon, saveCoupon } from "@/lib/server/services/coupon-service"

/**
 * Coupon administration. Creating and editing share one action because the
 * form is one form; the permission differs only on whether an id is present.
 */
export async function saveCouponAction(input: unknown) {
  return adminAction<typeof couponInputSchema, { id: string }>(
    { permission: "coupons.edit", schema: couponInputSchema, input },
    async ({ admin, data }) => {
      const { id } = await saveCoupon(admin, data)
      return { ok: true, message: data.id ? "Coupon saved." : "Coupon created.", data: { id } }
    }
  )
}

export async function deleteCouponAction(input: unknown) {
  return adminAction({ permission: "coupons.delete", schema: couponIdSchema, input }, async ({ admin, data }) => {
    await deleteCoupon(admin, data.id)
    return { ok: true, message: "Coupon deleted." }
  })
}
