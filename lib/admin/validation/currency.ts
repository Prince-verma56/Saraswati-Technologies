import { z } from "zod"

/** A rate is a decimal string, never a float, so precision survives the trip. */
const rateString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,10})?$/, "Use a decimal with up to 10 places, e.g. 0.0107550011")
  .refine((value) => Number(value) > 0, "An exchange rate must be greater than zero.")

export const saveRateSchema = z.object({
  targetCode: z.string().trim().length(3).toUpperCase(),
  rate: rateString,
  effectiveAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date."),
  notes: z.string().trim().max(300),
  /** Publishing is the act that makes a rate visible to visitors. */
  publish: z.boolean(),
})
export type SaveRateData = z.output<typeof saveRateSchema>

export const unpublishRateSchema = z.object({ targetCode: z.string().trim().length(3).toUpperCase() })

export const saveCurrencySchema = z.object({
  code: z.string().trim().length(3).toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter ISO code."),
  name: z.string().trim().min(2).max(60),
  symbol: z.string().trim().min(1).max(8),
  locale: z.string().trim().min(2).max(20),
  decimalDigits: z.number().int().min(0).max(4),
  isEnabled: z.boolean(),
  displayOrder: z.number().int().min(0).max(99),
})

export const currencySettingsSchema = z.object({
  defaultDisplayCode: z.string().trim().length(3).toUpperCase(),
  /** Manual rates need a generous window; a day would mark them stale at once. */
  rateValidityHours: z.number().int().min(1).max(8760),
  staleRatePolicy: z.enum(["show_with_notice", "hide"]),
})
