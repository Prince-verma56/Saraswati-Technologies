import "server-only"
import { sendTemplate } from "../email/service"
import { appUrl } from "./order-service"
import type { CustomerSummary } from "./customer-service"

/**
 * The e-mails a customer account produces.
 *
 * Five, and no more: verify, welcome, reset, password-changed, and the notice
 * that someone tried to register an address that already has an account.
 * Everything else a customer does — signing in, browsing, filling a bag — is
 * not news and is not e-mailed.
 *
 * ## Links are absolute, and built from the configured origin
 *
 * A verification link has to work in a mail client, where a relative path
 * means nothing. `APP_URL` is the single source of that origin, so pointing
 * production at the real domain is a configuration change rather than a code
 * change — and a message can never be sent carrying a localhost link unless
 * the deployment itself is configured with one.
 *
 * ## Why no token is ever logged
 *
 * The token in these links is a credential for the few minutes it lives: it
 * resets a password. It appears in the message and in nothing else — not a log
 * line, not an audit entry, not an error.
 */

type AccountEvent = "verify" | "welcome" | "reset" | "password_changed" | "duplicate_registration"

interface NotifyInput {
  customer: CustomerSummary
  /** Only for `verify` and `reset`. */
  token?: string
  expiresInMinutes?: number
}

function describeMinutes(minutes: number): string {
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440)
    return `${days} day${days === 1 ? "" : "s"}`
  }
  if (minutes >= 60) {
    const hours = Math.round(minutes / 60)
    return `${hours} hour${hours === 1 ? "" : "s"}`
  }
  return `${minutes} minutes`
}

export async function notifyCustomerAccount(event: AccountEvent, input: NotifyInput): Promise<void> {
  const { customer } = input
  const base = appUrl()

  const common = {
    customer_name: customer.name,
    customer_email: customer.email,
  }

  switch (event) {
    case "verify": {
      const minutes = input.expiresInMinutes ?? 24 * 60
      await sendTemplate({
        key: "customer_verify",
        to: customer.email,
        data: {
          ...common,
          action_url: `${base}/verify-email?token=${encodeURIComponent(input.token ?? "")}`,
          expires_in: describeMinutes(minutes),
        },
        // Keyed to the minute: a resend a few seconds later is the same
        // request twice, an hour later is a new one.
        dedupeKey: `customer:${customer.id}:verify:${new Date().toISOString().slice(0, 16)}`,
      })
      return
    }

    case "reset": {
      const minutes = input.expiresInMinutes ?? 30
      await sendTemplate({
        key: "customer_password_reset",
        to: customer.email,
        data: {
          ...common,
          action_url: `${base}/reset-password?token=${encodeURIComponent(input.token ?? "")}`,
          expires_in: describeMinutes(minutes),
        },
        dedupeKey: `customer:${customer.id}:reset:${new Date().toISOString().slice(0, 16)}`,
      })
      return
    }

    case "welcome":
      await sendTemplate({
        key: "customer_welcome",
        to: customer.email,
        data: common,
        dedupeKey: `customer:${customer.id}:welcome`,
      })
      return

    case "password_changed":
      await sendTemplate({
        key: "customer_password_changed",
        to: customer.email,
        data: common,
        dedupeKey: `customer:${customer.id}:pwchanged:${new Date().toISOString().slice(0, 16)}`,
      })
      return

    case "duplicate_registration":
      await sendTemplate({
        key: "customer_duplicate_registration",
        to: customer.email,
        data: common,
        dedupeKey: `customer:${customer.id}:dupe:${new Date().toISOString().slice(0, 13)}`,
      })
      return
  }
}
