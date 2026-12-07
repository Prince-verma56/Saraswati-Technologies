"use server"

import { z } from "zod"
import type { ActionResult } from "@/lib/admin/action-result"
import { resolveUnitPrice } from "@/lib/pricing/format"
import { toActionResult } from "@/lib/server/errors"
import { getRequestMeta } from "@/lib/server/request-context"
import { submitRequisition } from "@/lib/server/services/enquiry-service"
import { readPricingForSlugs } from "@/lib/server/services/product-pricing-service"

const linesSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().max(200),
        productSlug: z.string().max(160),
        variantLabel: z.string().max(80).optional(),
        quantity: z.number().int().min(1).max(10),
      })
    )
    .max(50),
})

export interface QuotedLine {
  id: string
  unitPrice: number | null
  lineTotal: number | null
}

export interface CartQuote {
  lines: QuotedLine[]
  total: number
  quoteCount: number
  everyLinePriced: boolean
}

/**
 * Re-prices the bag on the server, straight from the pricing table.
 *
 * The browser sends only what it is allowed to choose — the product, the
 * configuration and the quantity — and never an amount. Every figure in the
 * result comes from PostgreSQL, so a tampered or stale client total cannot
 * reach the checkout summary.
 */
export async function quoteCartAction(input: unknown): Promise<CartQuote> {
  const parsed = linesSchema.safeParse(input)
  if (!parsed.success) return { lines: [], total: 0, quoteCount: 0, everyLinePriced: false }

  const { lines } = parsed.data
  let pricing: Awaited<ReturnType<typeof readPricingForSlugs>> = {}
  try {
    pricing = await readPricingForSlugs(lines.map((line) => line.productSlug))
  } catch {
    // Without a database every line falls back to a quote rather than a guess.
  }

  const quoted = lines.map<QuotedLine>((line) => {
    const unitPrice = resolveUnitPrice(pricing[line.productSlug], line.variantLabel)
    return { id: line.id, unitPrice, lineTotal: unitPrice === null ? null : unitPrice * line.quantity }
  })
  const quoteCount = quoted.filter((line) => line.unitPrice === null).length

  return {
    lines: quoted,
    total: quoted.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0),
    quoteCount,
    everyLinePriced: quoted.length > 0 && quoteCount === 0,
  }
}

/**
 * Sends the SAP environment request.
 *
 * The request is stored as an enquiry before this returns, so the reference
 * the customer is shown belongs to a row that exists. A failure returns an
 * error rather than a reference: the confirmation screen is never shown for a
 * request that was not saved.
 */
export async function submitRequisitionAction(input: unknown): Promise<ActionResult<{ reference: string | null }>> {
  try {
    const result = await submitRequisition(input as Parameters<typeof submitRequisition>[0], await getRequestMeta())
    return { ok: true, data: result }
  } catch (error) {
    return toActionResult(error)
  }
}
