import { z } from "zod"
import { PAYMENT_PROVIDERS } from "@/lib/payments/types"

/**
 * What a customer may submit to place an order.
 *
 * Note what is absent: any amount. The browser sends which products, which
 * configuration and how many instances, and the server prices it. A total in
 * this payload would be ignored, so there is no field for one — a schema that
 * cannot express a tampered price is better than one that validates it away.
 */

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((value) => value === "" || /^\+?[\d\s()-]{7,}$/.test(value), "Please enter a valid phone number.")

export const checkoutLineSchema = z.object({
  productSlug: z.string().trim().min(1).max(160),
  variantLabel: z.string().trim().max(80).optional(),
  quantity: z.number().int().min(1).max(100),
  config: z
    .object({ months: z.number().int().min(1).max(120), users: z.number().int().min(1).max(100_000) })
    .optional(),
  subscription: z
    .object({
      months: z.number().int().min(1).max(60),
      users: z.number().int().min(1).max(10_000),
      couponCode: z.string().trim().toUpperCase().max(40).optional(),
    })
    .optional(),
})

export const placeOrderSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid e-mail address.")),
  phone,
  company: z.string().trim().max(160),
  /** Optional, and only meaningful for an Indian business buyer. */
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .max(15)
    .refine(
      (value) => value === "" || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(value),
      "Enter a valid 15-character GSTIN, or leave it blank."
    ),

  addressLine: z.string().trim().min(4, "Please enter your billing address.").max(300),
  city: z.string().trim().min(1, "Please enter your city.").max(120),
  postalCode: z.string().trim().min(3, "Please enter your postal code.").max(20),
  countryCode: z.string().trim().toUpperCase().length(2, "Please choose your country."),
  country: z.string().trim().min(1, "Please choose your country.").max(80),
  stateCode: z.string().trim().toUpperCase().max(6),
  state: z.string().trim().min(1, "Please enter your state, province or region.").max(120),

  provider: z.enum(PAYMENT_PROVIDERS),
  lines: z.array(checkoutLineSchema).min(1, "Your bag is empty.").max(50),
  /** Honeypot: hidden from people; bots tend to fill it. */
  website: z.string().max(200).optional(),
})

export type PlaceOrderInput = z.input<typeof placeOrderSchema>
export type PlaceOrderData = z.output<typeof placeOrderSchema>

export const orderNumberFor = (serial: number, mode: "demo" | "live") =>
  mode === "demo" ? `ST-DEMO-${String(serial).padStart(6, "0")}` : `ST-ORD-${String(serial).padStart(6, "0")}`
