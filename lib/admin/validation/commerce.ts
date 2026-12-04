import { z } from "zod"

/**
 * Commercial configuration: the tax the business charges.
 *
 * Display currencies and exchange rates used to live here too. They now have
 * their own tables and their own admin page, because a rate needs effective
 * dating, provenance, history and an explicit publish step that a settings
 * document cannot express.
 *
 * This is deliberately separate from Company Information. Those are identity
 * facts (name, address, phones); these are commercial settings that change on a
 * different rhythm, carry their own permission (`pricing.edit`) and affect what
 * every price on the site renders.
 */

export const commerceSettingsSchema = z.object({
  /**
   * Applied to a product that has no rate of its own. Verified at 18% across
   * six of the company's own product pages, with the listed price inclusive.
   */
  defaultTaxRatePercent: z
    .number()
    .int("Use a whole percentage.")
    .min(0, "A rate cannot be negative.")
    .max(100, "A rate cannot exceed 100%.")
    .nullable(),
  defaultTaxInclusive: z.boolean(),
  /** Wording shown beside a price, e.g. "GST". */
  taxLabel: z.string().trim().min(1, "Enter a tax label.").max(24),
})

export type CommerceSettings = z.infer<typeof commerceSettingsSchema>

/** Verified at 18% inclusive across six of the company's own product pages. */
export const DEFAULT_COMMERCE_SETTINGS: CommerceSettings = {
  defaultTaxRatePercent: 18,
  defaultTaxInclusive: true,
  taxLabel: "GST",
}
