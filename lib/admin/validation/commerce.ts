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

  /**
   * How the tax is *presented* on an order, an invoice and in e-mail.
   *
   *  - `single` — one line, "GST @ 18%". What the business asked for, and what
   *    its own product pages already show.
   *  - `split`  — the statutory heads: CGST + SGST within the seller's state,
   *    IGST to another state.
   *
   * Presentation only. The amount collected is identical either way, and the
   * supply's treatment (intra-state, inter-state, export) is still recorded on
   * every order regardless, so a split can be produced later from existing
   * records without re-deriving anything.
   *
   * Worth knowing before this reaches real customers: a GST *tax invoice* for
   * an intra-state supply is normally expected to show CGST and SGST
   * separately. A single combined line is fine for a quotation, an order
   * summary or a demo document; confirm with your accountant before issuing
   * live tax invoices this way.
   */
  taxPresentation: z.enum(["single", "split"]),

  /**
   * How GST is treated on a sale to a customer outside India.
   *
   * There is no safe default, which is why "unconfigured" is one. An export of
   * services is zero-rated only where the business supplies under a LUT or
   * bond; without one, GST is payable. That is a question about this company's
   * own filings, and getting it wrong means either charging a customer tax
   * they do not owe or under-collecting tax the business does.
   *
   * While this is "unconfigured", an international order is refused at
   * checkout with a message pointing the customer at a quotation. Nothing is
   * assumed on the owner's behalf.
   */
  exportTaxTreatment: z.enum(["unconfigured", "zero_rated", "taxed_as_domestic"]),
  /**
   * The LUT/bond reference printed on a zero-rated export invoice. Required by
   * the rules that make the zero-rating valid, so it is asked for here rather
   * than left to be remembered.
   */
  exportLutReference: z.string().trim().max(60),
})

export type CommerceSettings = z.infer<typeof commerceSettingsSchema>

/** Verified at 18% inclusive across six of the company's own product pages. */
export const DEFAULT_COMMERCE_SETTINGS: CommerceSettings = {
  defaultTaxRatePercent: 18,
  defaultTaxInclusive: true,
  taxLabel: "GST",
  // One combined line, as the business asked: the site's own product pages
  // have always shown a single "incl. GST (18%)" figure.
  taxPresentation: "single",
  // Deliberately unset: see the field's note. An owner decides this, not a default.
  exportTaxTreatment: "unconfigured",
  exportLutReference: "",
}

export const TAX_PRESENTATION_LABELS: Record<CommerceSettings["taxPresentation"], string> = {
  single: "One combined line — GST @ 18%",
  split: "Statutory heads — CGST + SGST, or IGST",
}

export const EXPORT_TREATMENT_LABELS: Record<CommerceSettings["exportTaxTreatment"], string> = {
  unconfigured: "Not configured — international orders are refused at checkout",
  zero_rated: "Zero-rated export under LUT/bond",
  taxed_as_domestic: "GST charged as on a domestic sale",
}
