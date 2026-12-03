"use server"

import { redirect } from "next/navigation"
import type { ActionResult } from "@/lib/admin/action-result"
import { changePasswordSchema, forgotPasswordSchema, loginSchema, setPasswordSchema, setupSchema } from "@/lib/admin/validation/auth"
import { hashToken } from "@/lib/server/auth/crypto"
import { getCurrentAdmin, requireAdminAction, safeAdminPath } from "@/lib/server/auth/guards"
import { clearSessionCookie, readSessionToken, setSessionCookie } from "@/lib/server/auth/session"
import { toActionResult } from "@/lib/server/errors"
import { getRequestMeta } from "@/lib/server/request-context"
import {
  authenticate,
  changeOwnPassword,
  completeInitialSetup,
  consumeTokenAndSetPassword,
  recordLogout,
  requestPasswordReset,
} from "@/lib/server/services/auth-service"

const GENERIC_LOGIN_ERROR = "The e-mail or password is incorrect, or the account is not active."

export async function loginAction(input: unknown): Promise<ActionResult> {
  let destination = "/admin"
  try {
    const data = loginSchema.parse(input)
    destination = safeAdminPath(data.next)
    const presented = await readSessionToken()
    const outcome = await authenticate(data, await getRequestMeta(), presented ? hashToken(presented) : null)
    if (!outcome.ok) {
      if (outcome.reason === "rate_limited") {
        const minutes = Math.max(1, Math.ceil((outcome.retryAfterSeconds ?? 900) / 60))
        return { ok: false, error: `Too many sign-in attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.` }
      }
      return { ok: false, error: GENERIC_LOGIN_ERROR }
    }
    await setSessionCookie(outcome.token, outcome.expiresAt, outcome.persistent)
  } catch (error) {
    return toActionResult(error)
  }
  redirect(destination)
}

export async function logoutAction(): Promise<void> {
  const admin = await getCurrentAdmin()
  if (admin) await recordLogout(admin.sessionId, { id: admin.user.id, email: admin.user.email }, await getRequestMeta())
  await clearSessionCookie()
  redirect("/admin/login?signedOut=1")
}

export async function setupAction(input: unknown): Promise<ActionResult> {
  try {
    const data = setupSchema.parse(input)
    const session = await completeInitialSetup(data, await getRequestMeta())
    await setSessionCookie(session.token, session.expiresAt, false)
  } catch (error) {
    return toActionResult(error)
  }
  redirect("/admin?welcome=1")
}

export async function acceptInvitationAction(input: unknown): Promise<ActionResult> {
  try {
    const data = setPasswordSchema.parse(input)
    await consumeTokenAndSetPassword(data.token, "invite", data.password, await getRequestMeta())
  } catch (error) {
    return toActionResult(error)
  }
  redirect("/admin/login?activated=1")
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const data = setPasswordSchema.parse(input)
    await consumeTokenAndSetPassword(data.token, "password_reset", data.password, await getRequestMeta())
  } catch (error) {
    return toActionResult(error)
  }
  redirect("/admin/login?reset=1")
}

/** Always answers the same way, so it cannot be used to discover accounts. */
export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const data = forgotPasswordSchema.parse(input)
    await requestPasswordReset(data.email, await getRequestMeta())
  } catch (error) {
    const result = toActionResult(error)
    if (!result.ok && result.fieldErrors) return result
    console.error("[auth] password reset request failed", error)
  }
  return { ok: true, message: "If that address belongs to an active administrator, recovery has been started." }
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const admin = await requireAdminAction()
    const data = changePasswordSchema.parse(input)
    await changeOwnPassword({ ...admin.user, sessionId: admin.sessionId }, data.currentPassword, data.password, await getRequestMeta())
    return { ok: true, message: "Password updated. Your other sessions were signed out." }
  } catch (error) {
    return toActionResult(error)
  }
}
