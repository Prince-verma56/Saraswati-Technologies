import "server-only"
import { getEnv } from "./env"

export interface MailMessage {
  to: string
  subject: string
  text: string
}

/** True when a transactional e-mail provider is configured. */
export function isMailConfigured(): boolean {
  const env = getEnv()
  return env.MAIL_PROVIDER === "resend" && Boolean(env.RESEND_API_KEY && env.MAIL_FROM)
}

/**
 * Sends a plain-text e-mail through the configured provider. Returns false
 * (never throws) so callers can fall back to administrator-assisted delivery.
 * Message bodies are never logged because they may contain one-time links.
 */
export async function sendMail(message: MailMessage): Promise<boolean> {
  const env = getEnv()
  if (!isMailConfigured()) return false
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [message.to], subject: message.subject, text: message.text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) console.error("[mail] provider rejected message", response.status)
    return response.ok
  } catch (error) {
    console.error("[mail] delivery failed", error instanceof Error ? error.message : error)
    return false
  }
}
