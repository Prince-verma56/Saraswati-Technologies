import { z } from "zod"

/**
 * Coupon definition, as an administrator enters it and as the server stores it.
 *
 * Eligibility lists are empty when the coupon is unrestricted. A percentage is
 * capped at 100 and a fixed amount at the same ceiling the rest of the pricing
 * domain uses, so a typo cannot produce a negative invoice.
 */

const trimmed = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

export const COUPON_DISCOUNT_TYPES = ["percent", "fixed"] as const
export type CouponDiscountType = (typeof COUPON_DISCOUNT_TYPES)[number]

export const COUPON_DISCOUNT_TYPE_LABELS: Record<CouponDiscountType, string> = {
  percent: "Percentage off",
  fixed: "Fixed rupee amount off",
}

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
  .nullable()

export const couponInputSchema = z
  .object({
    id: z.uuid().nullable(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "A code needs at least 3 characters.")
      .max(40, "Use at most 40 characters.")
      .regex(/^[A-Z0-9][A-Z0-9_-]*$/, "Use letters, digits, hyphens and underscores only."),
    description: trimmed(160),
    discountType: z.enum(COUPON_DISCOUNT_TYPES),
    discountValue: z
      .number({ error: "Enter a discount." })
      .int("Use a whole number.")
      .min(1, "A discount must be above zero.")
      .max(100_000_000, "That value looks wrong — check it."),
    startsOn: isoDate,
    expiresOn: isoDate,
    productSlugs: z.array(z.string().trim().min(2).max(160)).max(200),
    durationMonths: z.array(z.number().int().min(1).max(60)).max(24),
    minSubtotal: z.number().int().min(1).max(100_000_000).nullable(),
    maxRedemptions: z.number().int().min(1).max(1_000_000).nullable(),
    stackable: z.boolean(),
    active: z.boolean(),
    notes: trimmed(2000),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percent" && data.discountValue > 100) {
      ctx.addIssue({ code: "custom", path: ["discountValue"], message: "A percentage cannot exceed 100." })
    }
    if (data.startsOn && data.expiresOn && data.expiresOn < data.startsOn) {
      ctx.addIssue({ code: "custom", path: ["expiresOn"], message: "The expiry date is before the start date." })
    }
  })

export type CouponInput = z.input<typeof couponInputSchema>
export type CouponData = z.output<typeof couponInputSchema>

export const couponIdSchema = z.object({ id: z.uuid() })

/** What the public site sends when a visitor applies a code. */
export const couponAttemptSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, "Enter a coupon code.").max(40),
  productSlug: z.string().trim().min(2).max(160),
  months: z.number().int().min(1).max(60),
  users: z.number().int().min(1).max(10_000),
})

export const EMPTY_COUPON: CouponData = {
  id: null,
  code: "",
  description: "",
  discountType: "percent",
  discountValue: 10,
  startsOn: null,
  expiresOn: null,
  productSlugs: [],
  durationMonths: [],
  minSubtotal: null,
  maxRedemptions: null,
  stackable: false,
  active: true,
  notes: "",
}
