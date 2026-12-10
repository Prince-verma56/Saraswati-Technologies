import "server-only"
import type { CommerceSettings } from "@/lib/admin/validation/commerce"
import { gstStateCode } from "./gst-states"

/**
 * How GST is split on an order.
 *
 * The amounts are not invented here. Each line already carries the rate the
 * business published for that product, and the listed price already contains
 * the tax where it is inclusive. What this decides is the *treatment*: which
 * heads that same amount is reported under.
 *
 *  - **Intra-state** — buyer in the seller's own state. CGST + SGST.
 *  - **Inter-state** — buyer elsewhere in India. IGST.
 *  - **Export** — buyer outside India. There is no correct answer the code can
 *    pick: zero-rating depends on whether this business supplies under a LUT
 *    or bond. The owner configures it; until they do, an international order
 *    is refused rather than guessed at.
 *
 * The seller's state comes from the first two digits of the verified GSTIN,
 * which is what they mean, rather than from a constant somebody has to
 * remember to change.
 *
 * ## Treatment and presentation are separate
 *
 * The treatment above is a fact about the supply and is recorded on every
 * order whatever is displayed. How it is *shown* is a setting: `single` prints
 * one combined "GST @ 18%" line, `split` prints the statutory heads. The
 * amount is identical either way, and because the treatment is stored, a split
 * can be produced later from records written under the single setting.
 */

export type TaxTreatment = "intra_state" | "inter_state" | "export" | "exempt"

export interface TaxLine {
  label: string
  ratePercent: number
  amount: number
}

export interface TaxBreakdown {
  treatment: TaxTreatment
  /** The net of tax, in whole rupees. */
  taxableAmount: number
  taxAmount: number
  lines: TaxLine[]
  /** The rate applied, where a single one covers the order. */
  ratePercent: number | null
  /** Printed on a zero-rated invoice, where one applies. */
  lutReference?: string
}

export interface TaxRefusal {
  ok: false
  reason: "export_unconfigured"
  message: string
}

export type TaxResult = ({ ok: true } & TaxBreakdown) | TaxRefusal

/** State code from a GSTIN: the first two digits are the state, by definition. */
export function sellerStateCode(gstin: string | null | undefined): string {
  const trimmed = (gstin ?? "").trim()
  return /^\d{2}/.test(trimmed) ? trimmed.slice(0, 2) : ""
}

export interface TaxInput {
  /** Net of discount, in whole rupees — the figure tax is reckoned on. */
  netAmount: number
  /** The tax already contained in `netAmount`, where prices are inclusive. */
  inclusiveTaxAmount: number
  ratePercent: number | null
  buyerCountryCode: string
  /**
   * The buyer's ISO 3166-2 subdivision code, e.g. "RJ" — what the billing form
   * collects. It is translated to the GST numbering here rather than at the
   * call site, so no caller can compare the two systems by mistake.
   */
  buyerStateCode: string
  sellerGstin: string | null
  settings: Pick<CommerceSettings, "taxLabel" | "exportTaxTreatment" | "exportLutReference" | "taxPresentation">
}

/**
 * The displayed tax lines for a treatment.
 *
 * Splitting into halves puts the remainder on the first line, so CGST and SGST
 * always sum to the whole rather than losing a rupee to rounding.
 */
function presentTax(
  treatment: TaxTreatment,
  amount: number,
  ratePercent: number,
  label: string,
  presentation: CommerceSettings["taxPresentation"]
): TaxLine[] {
  if (presentation === "single") return [{ label, ratePercent, amount }]
  if (treatment === "intra_state") {
    const half = Math.round(amount / 2)
    return [
      { label: `C${label}`, ratePercent: ratePercent / 2, amount: half },
      { label: `S${label}`, ratePercent: ratePercent / 2, amount: amount - half },
    ]
  }
  return [{ label: `I${label}`, ratePercent, amount }]
}

export function computeTax(input: TaxInput): TaxResult {
  const country = input.buyerCountryCode.trim().toUpperCase()
  const label = input.settings.taxLabel || "GST"

  if (country !== "IN") {
    if (input.settings.exportTaxTreatment === "unconfigured") {
      return {
        ok: false,
        reason: "export_unconfigured",
        message:
          "Tax treatment for sales outside India has not been configured, so this order cannot be priced automatically. " +
          "Please request a quotation and our team will confirm the applicable tax.",
      }
    }

    if (input.settings.exportTaxTreatment === "zero_rated") {
      // Zero-rated: the tax component comes out of the price rather than being
      // kept and relabelled. The customer pays the net.
      return {
        ok: true,
        treatment: "export",
        taxableAmount: input.netAmount - input.inclusiveTaxAmount,
        taxAmount: 0,
        lines: [],
        ratePercent: 0,
        lutReference: input.settings.exportLutReference || undefined,
      }
    }
    // Taxed as domestic: reported under IGST, which is the inter-state head.
  }

  const rate = input.ratePercent
  if (rate === null || rate <= 0 || input.inclusiveTaxAmount <= 0) {
    return {
      ok: true,
      treatment: country === "IN" ? "intra_state" : "export",
      taxableAmount: input.netAmount,
      taxAmount: 0,
      lines: [],
      ratePercent: rate,
    }
  }

  const taxable = input.netAmount - input.inclusiveTaxAmount
  const seller = sellerStateCode(input.sellerGstin)
  const buyer = gstStateCode(input.buyerStateCode)
  const sameState = country === "IN" && seller !== "" && seller === buyer

  const treatment: TaxTreatment = sameState ? "intra_state" : country === "IN" ? "inter_state" : "export"

  return {
    ok: true,
    treatment,
    taxableAmount: taxable,
    taxAmount: input.inclusiveTaxAmount,
    ratePercent: rate,
    lines: presentTax(treatment, input.inclusiveTaxAmount, rate, label, input.settings.taxPresentation),
  }
}
