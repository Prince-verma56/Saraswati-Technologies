import "server-only"
import type { Transporter } from "nodemailer"
import { getEnv } from "./env"

/**
 * Transactional e-mail.
 *
 * Two providers behind one function: SMTP through Nodemailer (Gmail while this
 * is being tested, the client's own mailbox later — only the environment
 * changes, no code does) and the original Resend HTTP API. With neither
 * configured `sendMail` returns false rather than throwing, so every caller can
 * fall back to administrator-assisted delivery.
 *
 * Nothing here logs a message body, a recipient's details or a credential: a
 * body may carry a one-time link, and the SMTP password is a Google App
 * Password that grants access to the whole account.
 */

export interface MailAttachment {
  filename: string
  content: Buffer
  contentType: string
}

export interface MailMessage {
  to: string
  subject: string
  /** Always provided: every message has a plain-text alternative. */
  text: string
  html?: string
  attachments?: MailAttachment[]
  replyTo?: string
}

export interface MailResult {
  ok: boolean
  /** The provider's id, kept on the delivery log for support. */
  messageId?: string
  /** Why it failed, for the log. Never includes the body or a credential. */
  error?: string
}

function smtpConfigured(): boolean {
  const env = getEnv()
  return env.MAIL_PROVIDER === "smtp" && Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD)
}

function resendConfigured(): boolean {
  const env = getEnv()
  return env.MAIL_PROVIDER === "resend" && Boolean(env.RESEND_API_KEY && env.MAIL_FROM)
}

/** True when a transactional e-mail provider is configured. */
export function isMailConfigured(): boolean {
  return smtpConfigured() || resendConfigured()
}

/** The address messages are sent from, formatted for a header. */
export function mailFrom(): string {
  const env = getEnv()
  if (env.MAIL_PROVIDER === "smtp") {
    const address = env.EMAIL_FROM_ADDRESS || env.SMTP_USER || ""
    return env.EMAIL_FROM_NAME ? `${env.EMAIL_FROM_NAME} <${address}>` : address
  }
  return env.MAIL_FROM ?? ""
}

/** Where internal notifications go. Falls back to the sender's own mailbox. */
export function adminNotificationAddress(): string {
  const env = getEnv()
  return env.ADMIN_NOTIFICATION_EMAIL || env.EMAIL_FROM_ADDRESS || env.SMTP_USER || env.MAIL_FROM || ""
}

/**
 * One connection pool for the process.
 *
 * Opening a TLS session per message is slow and, on Gmail, looks like abuse.
 * The transport is created on first use so a misconfigured environment costs
 * nothing until something actually tries to send.
 */
let transporter: Transporter | null = null

async function getTransporter(): Promise<Transporter> {
  if (transporter) return transporter
  const env = getEnv()
  const { createTransport } = await import("nodemailer")
  transporter = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // Port 465 is implicit TLS; 587 upgrades with STARTTLS.
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    pool: true,
    maxConnections: 3,
    maxMessages: 50,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
  return transporter
}

/**
 * Checks the credentials against the server without sending anything.
 *
 * Used by the admin mail settings screen, so a wrong App Password is found by
 * someone looking at a settings page rather than by a customer not receiving
 * their invoice.
 */
export async function verifyMailTransport(): Promise<MailResult> {
  if (!isMailConfigured()) return { ok: false, error: "No e-mail provider is configured." }
  if (!smtpConfigured()) return { ok: true }
  try {
    const transport = await getTransporter()
    await transport.verify()
    return { ok: true }
  } catch (error) {
    transporter = null
    return { ok: false, error: describe(error) }
  }
}

/**
 * Sends one message. Never throws: a false result is a normal outcome that the
 * delivery log records and the caller can retry.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  if (smtpConfigured()) return sendViaSmtp(message)
  if (resendConfigured()) return sendViaResend(message)
  return { ok: false, error: "No e-mail provider is configured." }
}

async function sendViaSmtp(message: MailMessage): Promise<MailResult> {
  try {
    const transport = await getTransporter()
    const info = await transport.sendMail({
      from: mailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      replyTo: message.replyTo,
      attachments: message.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content,
        contentType: file.contentType,
      })),
    })
    return { ok: true, messageId: info.messageId }
  } catch (error) {
    // A pooled transport can hold a dead socket after a network blip; drop it
    // so the next attempt reconnects rather than failing the same way.
    transporter = null
    const reason = describe(error)
    console.error("[mail] smtp delivery failed:", reason)
    return { ok: false, error: reason }
  }
}

async function sendViaResend(message: MailMessage): Promise<MailResult> {
  const env = getEnv()
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        ...(message.attachments?.length
          ? {
              attachments: message.attachments.map((file) => ({
                filename: file.filename,
                content: file.content.toString("base64"),
              })),
            }
          : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      console.error("[mail] provider rejected message", response.status)
      return { ok: false, error: `Provider responded ${response.status}.` }
    }
    const body = (await response.json().catch(() => ({}))) as { id?: string }
    return { ok: true, messageId: body.id }
  } catch (error) {
    const reason = describe(error)
    console.error("[mail] delivery failed:", reason)
    return { ok: false, error: reason }
  }
}

/**
 * A safe one-line reason. Provider errors can echo the envelope back, so only
 * the code and a trimmed message are kept — never the payload.
 */
function describe(error: unknown): string {
  if (error && typeof error === "object") {
    const candidate = error as { code?: string; responseCode?: number; message?: string }
    const parts = [candidate.code, candidate.responseCode ? `SMTP ${candidate.responseCode}` : undefined, candidate.message]
    const joined = parts.filter(Boolean).join(" · ")
    if (joined) return joined.slice(0, 300)
  }
  return error instanceof Error ? error.message.slice(0, 300) : "Unknown error"
}
