import { z } from "zod"
import { PRICING_MODES } from "@/lib/pricing/types"

/** Rupee amounts are whole numbers; the cap is far above any published figure. */
const rupees = z
  .number({ error: "Enter an amount in rupees." })
  .int("Use whole rupees.")
  .min(1, "Enter an amount above zero.")
  .max(100_000_000, "That amount looks wrong — check it.")

const trimmed = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

export const priceVariantSchema = z.object({
  label: trimmed(80),
  amount: rupees,
  note: trimmed(80),
})

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
  .nullable()

const commercialFields = {
  pricingMode: z.enum(PRICING_MODES),
  priceAmount: rupees.nullable(),
  currency: z.literal("INR"),
  priceLabel: trimmed(60),
  billingPeriod: trimmed(60),
  taxDisplayText: trimmed(160),
  taxRatePercent: z
    .number()
    .int("Use a whole percentage.")
    .min(0, "A rate cannot be negative.")
    .max(100, "A rate cannot exceed 100%.")
    .nullable(),
  taxInclusive: z.boolean(),
  showPrice: z.boolean(),
}

/**
 * A mode that promises a figure must carry one, and "Starting from" only means
 * something when there is more than one verified option to start from.
 */
function requireAmountForPricedModes(
  data: { pricingMode: string; priceAmount: number | null; variants?: { amount: number }[] },
  ctx: z.RefinementCtx
) {
  if (data.pricingMode !== "fixed" && data.pricingMode !== "from") return
  const lowest = data.variants?.length ? Math.min(...data.variants.map((variant) => variant.amount)) : null
  if (data.priceAmount === null && lowest === null) {
    ctx.addIssue({ code: "custom", path: ["priceAmount"], message: "Enter an amount, or choose “Request a quote”." })
  }
  if (data.pricingMode === "from" && (data.variants?.length ?? 0) < 2) {
    ctx.addIssue({ code: "custom", path: ["variants"], message: "“Starting from” needs at least two configuration options." })
  }
}

export const productPricingInputSchema = z
  .object({
    productSlug: z
      .string()
      .trim()
      .min(2)
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Unknown product."),
    ...commercialFields,
    pricingNotes: trimmed(2000),
    variants: z.array(priceVariantSchema).max(12, "Add at most 12 configuration options."),
    validUntil: isoDate,
  })
  .superRefine(requireAmountForPricedModes)

export type ProductPricingInput = z.input<typeof productPricingInputSchema>
export type ProductPricingData = z.output<typeof productPricingInputSchema>

/** Commercial block embedded in the service editor and the published snapshot. */
export const servicePricingSchema = z
  .object({
    ...commercialFields,
    pricingDescription: trimmed(240),
  })
  .superRefine((data, ctx) => requireAmountForPricedModes({ ...data, variants: [] }, ctx))

export type ServicePricingData = z.output<typeof servicePricingSchema>

export const DEFAULT_SERVICE_PRICING_INPUT: ServicePricingData = {
  pricingMode: "quote",
  priceAmount: null,
  currency: "INR",
  priceLabel: "",
  billingPeriod: "",
  taxDisplayText: "",
  taxRatePercent: null,
  taxInclusive: true,
  pricingDescription: "",
  showPrice: false,
}

export const pricingSlugSchema = z.object({ slug: z.string().trim().min(2).max(160) })
