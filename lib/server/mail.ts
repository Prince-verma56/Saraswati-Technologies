import "server-only"
import type { Transporter } from "nodemailer"
import { getEnv } from "./env"

/**
 * Transactional e-mail.
 *
 * Two providers behind one function: SMTP through Nodemailer (Gmail SMTP on the
 * business mailbox, support@saraswatitechnologies.in) and the original Resend
 * HTTP API. With neither configured `sendMail` returns false rather than
 * throwing, so every caller can fall back to administrator-assisted delivery.
 *
 * `sendMail` is the only exit from the application to a mail server, which is
 * why the **demo recipient override** is enforced here rather than one layer
 * up in the template service. The templated path is not the only sender — the
 * administrator invitation and password-reset messages call `sendMail`
 * directly — so a gate placed anywhere else would have a way around it.
 *
 * Nothing here logs a message body, a recipient's details or a credential: a
 * body may carry a one-time link, and the SMTP password is a Google App
 * Password that grants access to the whole account.
 */

export interface MailAttachment {
  filename: string
  content: Buffer
  contentType: string
  /**
   * Set to reference the file from the HTML by `cid:<value>` instead of
   * showing it as a download — how the brand mark reaches a client that
   * blocks remote images.
   */
  cid?: string
}

export interface MailMessage {
  to: string
  subject: string
  /** Always provided: every message has a plain-text alternative. */
  text: string
  html?: string
  attachments?: MailAttachment[]
  replyTo?: string
  /**
   * Set by the template service, which already renders its own simulation
   * banner and "[DEMO]" subject. It stops the gate below labelling the same
   * message twice; it never exempts a message from being redirected.
   */
  demoLabelled?: boolean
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

/**
 * Where internal notifications go — new order, new enquiry, payment, invoice.
 *
 * Deliberately its own variable rather than a reuse of the sender: the mailbox
 * that sends and the mailbox that is notified are the same today and must be
 * changeable apart tomorrow. Falls back to the sender only so a half-filled
 * environment still reaches someone.
 */
export function adminNotificationAddress(): string {
  const env = getEnv()
  return env.ADMIN_NOTIFICATION_EMAIL || env.EMAIL_FROM_ADDRESS || env.SMTP_USER || env.MAIL_FROM || ""
}

/**
 * True when every outgoing message is redirected to the demo inbox.
 *
 * Read live from `process.env` as well as from the validated snapshot: the
 * demo scripts force the flag on at runtime, and `getEnv()` caches its parse
 * on first use. Either source turning it on wins, because the failure that
 * matters is a real customer being e-mailed by a rehearsal.
 */
export function emailDemoMode(): boolean {
  return process.env.EMAIL_DEMO_MODE === "true" || getEnv().EMAIL_DEMO_MODE
}

/** The inbox demo mode delivers to. */
export function demoRecipient(): string {
  const env = getEnv()
  return process.env.EMAIL_DEMO_RECIPIENT?.trim() || env.EMAIL_DEMO_RECIPIENT || adminNotificationAddress()
}

/**
 * The demo gate. Every message passes through it on its way to a provider.
 *
 * Redirects the recipient, marks the subject, and keeps the address the
 * message was *meant* for as internal metadata only — a header on a message
 * that, by then, can only be going to our own inbox.
 *
 * Takes the settings as an argument rather than reading them, so the one
 * decision that keeps a rehearsal away from a real customer can be tested
 * directly instead of inferred from a cached environment snapshot.
 */
export function applyDemoOverride(
  message: MailMessage,
  settings: { demo: boolean; inbox: string } = { demo: emailDemoMode(), inbox: demoRecipient() }
): {
  message: MailMessage
  headers?: Record<string, string>
} {
  if (!settings.demo) return { message }

  const recipient = settings.inbox
  if (!recipient) {
    // Refusing is the safe outcome: without an inbox to divert to, delivering
    // as addressed would contact the real customer.
    return { message: { ...message, to: "" } }
  }

  const intended = message.to
  const subject = message.subject.startsWith("[DEMO]") ? message.subject : `[DEMO] ${message.subject}`

  // The template service renders its own banner; anything else (invitations,
  // password resets) gets a plain-text one here so no unmarked message exists.
  const notice = [
    "[DEMO] Simulated message from a Saraswati Technologies test run.",
    `Addressed to ${intended}; redirected to this inbox. No real customer was contacted and no payment was taken.`,
    "",
    "",
  ].join("\n")

  return {
    message: {
      ...message,
      to: recipient,
      subject,
      text: message.demoLabelled ? message.text : notice + message.text,
    },
    headers: {
      "X-Saraswati-Demo": "true",
      "X-Saraswati-Intended-Recipient": intended,
    },
  }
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
 *
 * The demo override is applied here, once, before either provider is chosen.
 * Every caller — templated or not — passes through it.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  const { message: outgoing, headers } = applyDemoOverride(message)
  if (!outgoing.to) {
    return { ok: false, error: "Demo mode is on but no demo recipient is configured; refusing to deliver." }
  }
  if (smtpConfigured()) return sendViaSmtp(outgoing, headers)
  if (resendConfigured()) return sendViaResend(outgoing, headers)
  return { ok: false, error: "No e-mail provider is configured." }
}

async function sendViaSmtp(message: MailMessage, headers?: Record<string, string>): Promise<MailResult> {
  try {
    const transport = await getTransporter()
    const info = await transport.sendMail({
      from: mailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      replyTo: message.replyTo,
      headers,
      attachments: message.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content,
        contentType: file.contentType,
        ...(file.cid ? { cid: file.cid, contentDisposition: "inline" as const } : {}),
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

async function sendViaResend(message: MailMessage, headers?: Record<string, string>): Promise<MailResult> {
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
        ...(headers ? { headers } : {}),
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
