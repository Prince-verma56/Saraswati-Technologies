"use server"

import type { ActionResult } from "@/lib/admin/action-result"
import { toActionResult } from "@/lib/server/errors"
import { getRequestMeta } from "@/lib/server/request-context"
import { submitPublicEnquiry } from "@/lib/server/services/enquiry-service"

/**
 * Public contact-form submission. Validation, the honeypot, the enquiry switch
 * and rate limiting are enforced in the enquiry service on the server.
 */
export async function submitEnquiryAction(input: unknown): Promise<ActionResult<{ reference: string | null }>> {
  try {
    const result = await submitPublicEnquiry(input as Parameters<typeof submitPublicEnquiry>[0], await getRequestMeta())
    return { ok: true, data: result }
  } catch (error) {
    return toActionResult(error)
  }
}
