"use server"

import { redirect } from "next/navigation"
import type { ActionResult } from "@/lib/admin/action-result"
import { safeRedirect } from "@/lib/admin/validation/customer-auth"
import { toActionResult } from "@/lib/server/errors"
import { getRequestMeta } from "@/lib/server/request-context"
import {
  clearCustomerCookie,
  currentCustomer,
  revokeCustomerSession,
  setCustomerCookie,
} from "@/lib/server/auth/customer-session"
import {
  changeCustomerPassword,
  registerCustomer,
  requestPasswordReset,
  resendVerification,
  resetCustomerPassword,
  signInCustomer,
  updateCustomerProfile,
} from "@/lib/server/services/customer-service"

/**
 * Customer authentication endpoints.
 *
 * Each returns a plain result rather than throwing at the browser, and the
 * wording is chosen so that none of them reveals whether an address has an
 * account. Where the service deliberately does nothing — an unknown address
 * asking for a reset — the action still answers success, because the answer a
 * stranger sees must not depend on the answer.
 */

export async function registerAction(input: unknown): Promise<ActionResult<{ email: string }>> {
  try {
    const result = await registerCustomer(input, await getRequestMeta())
    return { ok: true, data: { email: result.email } }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function resendVerificationAction(input: unknown): Promise<ActionResult<null>> {
  try {
    await resendVerification(input, await getRequestMeta())
    // Always the same answer, whether or not anything was sent.
    return { ok: true, data: null }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function signInAction(input: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    const body = input as { next?: string }
    const result = await signInCustomer(input, await getRequestMeta())
    await setCustomerCookie(result.token, result.expiresAt, result.persistent)
    return { ok: true, data: { redirectTo: safeRedirect(body.next) } }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function signOutAction(): Promise<void> {
  const identity = await currentCustomer()
  if (identity) await revokeCustomerSession(identity.sessionId)
  await clearCustomerCookie()
  redirect("/sign-in")
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult<null>> {
  try {
    await requestPasswordReset(input, await getRequestMeta())
    return { ok: true, data: null }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult<null>> {
  try {
    await resetCustomerPassword(input, await getRequestMeta())
    return { ok: true, data: null }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function changePasswordAction(input: unknown): Promise<ActionResult<null>> {
  try {
    const identity = await currentCustomer()
    if (!identity) return { ok: false, error: "Please sign in again." }
    await changeCustomerPassword(identity.customer.id, input, await getRequestMeta())
    // Every session was just revoked, including this one.
    await clearCustomerCookie()
    return { ok: true, data: null }
  } catch (error) {
    return toActionResult(error)
  }
}

export async function updateProfileAction(input: unknown): Promise<ActionResult<{ name: string }>> {
  try {
    const identity = await currentCustomer()
    if (!identity) return { ok: false, error: "Please sign in again." }
    const updated = await updateCustomerProfile(identity.customer.id, input)
    return { ok: true, data: { name: updated.name } }
  } catch (error) {
    return toActionResult(error)
  }
}
