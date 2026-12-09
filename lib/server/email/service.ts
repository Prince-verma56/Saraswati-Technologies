import "server-only"
import { eq } from "drizzle-orm"
import { EMAIL_TEMPLATES, templateDefinition, type EmailTemplateDefinition } from "@/lib/email/catalogue"
import { getDb } from "../db/client"
import { emailLog, emailTemplates } from "../db/schema"
import { getEnv } from "../env"
import { adminNotificationAddress, isMailConfigured, sendMail, type MailAttachment } from "../mail"
import { readCompanySettings } from "../services/settings-service"
import { placeholdersUsed, renderEmail, substitute } from "./render"

/**
 * The one way the application sends a transactional e-mail.
 *
 * Everything funnels through `sendTemplate`, which is where three guarantees
 * live — and the reason they are here and not in the templates:
 *
 *  1. **The demo recipient override.** With `EMAIL_DEMO_MODE=true` every
 *     message goes to the test inbox instead of the person it names. A
 *     template cannot opt out, because a template never chooses the recipient.
 *  2. **De-duplication.** Each send carries a `dedupeKey`, held by a unique
 *     index. A retried webhook or a double submit cannot produce a second
 *     "payment received" message.
 *  3. **The delivery log.** Every attempt is recorded with its outcome, so a
 *     failure is visible in the admin panel instead of vanishing.
 */

export interface SendTemplateInput {
  key: string
  to: string
  /** Values for the template's {{placeholders}}. */
  data?: Record<string, string>
  /** Extra rows rendered as a detail table. */
  rows?: { label: string; value: string }[]
  attachments?: MailAttachment[]
  /**
   * What this send is about, e.g. `order:<id>:payment_successful`. Held by a
   * unique index: the same thing is never e-mailed twice. Defaults to the
   * template key plus the recipient plus the minute, which de-duplicates an
   * accidental double submit but not a legitimate resend an hour later.
   */
  dedupeKey?: string
  orderId?: string
  /** Marks the message as a rehearsal, with the reason shown in a banner. */
  demoNotice?: string
}

export interface SendTemplateResult {
  ok: boolean
  skipped?: "disabled" | "duplicate" | "unconfigured"
  messageId?: string
  error?: string
  /** Where it actually went, which differs from `to` in demo mode. */
  deliveredTo?: string
  subject?: string
}

/** True when every outgoing message is redirected to the test inbox. */
export function emailDemoMode(): boolean {
  return process.env.EMAIL_DEMO_MODE === "true"
}

/** The inbox demo mode delivers to. */
export function demoRecipient(): string {
  return process.env.EMAIL_DEMO_RECIPIENT || adminNotificationAddress()
}

/**
 * The stored copy of a template, falling back to the catalogue default when an
 * administrator has not edited it yet (or there is no database).
 */
async function loadTemplate(key: string): Promise<{ definition: EmailTemplateDefinition; stored?: typeof emailTemplates.$inferSelect } | null> {
  const definition = templateDefinition(key)
  if (!definition) return null
  try {
    const [stored] = await getDb().select().from(emailTemplates).where(eq(emailTemplates.key, key))
    return { definition, stored }
  } catch {
    return { definition }
  }
}

export interface PreparedEmail {
  subject: string
  html: string
  text: string
  enabled: boolean
  audience: EmailTemplateDefinition["audience"]
  attachesInvoice: boolean
}

/**
 * Renders a message without sending it. Used by the preview in the admin test
 * runner, so what is previewed is byte-for-byte what would be delivered.
 */
export async function prepareTemplate(
  key: string,
  data: Record<string, string>,
  options: { rows?: { label: string; value: string }[]; demoNotice?: string; redirectedFrom?: string } = {}
): Promise<PreparedEmail | null> {
  const loaded = await loadTemplate(key)
  if (!loaded) return null
  const { definition, stored } = loaded

  const company = await readCompanySettings().catch(() => null)
  const env = getEnv()
  const siteUrl = env.APP_URL ?? "https://saraswatitechnologies.in"

  const values: Record<string, string> = {
    company_name: company?.companyName ?? "Saraswati Technologies",
    site_url: siteUrl,
    year: String(new Date().getFullYear()),
    ...data,
  }

  const subject = substitute(stored?.subject ?? definition.subject, values, false)
  const ctaPath = substitute(stored?.ctaPath ?? definition.ctaPath, values, false)
  const ctaUrl = ctaPath.startsWith("http") ? ctaPath : `${siteUrl}${ctaPath.startsWith("/") ? "" : "/"}${ctaPath}`

  const rendered = renderEmail({
    subject,
    preheader: substitute(stored?.preheader ?? definition.preheader, values, false),
    heading: substitute(stored?.heading ?? definition.heading, values, false),
    body: substitute(stored?.body ?? definition.body, values, false),
    ctaLabel: substitute(stored?.ctaLabel ?? definition.ctaLabel, values, false),
    ctaUrl,
    rows: options.rows,
    demoNotice: options.demoNotice,
    redirectedFrom: options.redirectedFrom,
    companyName: values.company_name,
    siteUrl,
    supportEmail: company?.supportEmail ?? "support@saraswatitechnologies.in",
  })

  return {
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    enabled: stored?.enabled ?? true,
    audience: definition.audience,
    attachesInvoice: Boolean(definition.attachesInvoice),
  }
}

/**
 * Sends one templated message.
 *
 * Never throws: a failure is logged and returned, because a transactional
 * e-mail must not be able to roll back the thing it is reporting on.
 */
export async function sendTemplate(input: SendTemplateInput): Promise<SendTemplateResult> {
  const definition = templateDefinition(input.key)
  if (!definition) return { ok: false, error: `Unknown template "${input.key}".` }

  const demo = emailDemoMode()
  const intendedRecipient = input.to
  // The override is applied here, once, for every pathway. Nothing downstream
  // is given the chance to address a real customer while demo mode is on.
  const recipient = demo ? demoRecipient() : intendedRecipient
  if (!recipient) return { ok: false, error: "No recipient." }

  const demoNotice =
    input.demoNotice ??
    (demo
      ? "This is a simulated transaction from a test run. No payment was taken and no real customer was contacted."
      : undefined)

  const prepared = await prepareTemplate(input.key, input.data ?? {}, {
    rows: input.rows,
    demoNotice,
    redirectedFrom: demo && intendedRecipient !== recipient ? intendedRecipient : undefined,
  })
  if (!prepared) return { ok: false, error: `Unknown template "${input.key}".` }
  if (!prepared.enabled) return { ok: false, skipped: "disabled" }

  // The [DEMO] prefix is added last, so it survives any subject an
  // administrator has edited.
  const subject = demo ? `[DEMO] ${prepared.subject}` : prepared.subject

  const dedupeKey =
    input.dedupeKey ?? `${input.key}:${recipient}:${new Date().toISOString().slice(0, 16)}`

  // Claim the send before attempting it. The unique index is what actually
  // prevents a duplicate; a check-then-send would still race.
  let logId: string | null = null
  try {
    const [row] = await getDb()
      .insert(emailLog)
      .values({
        templateKey: input.key,
        toEmail: recipient,
        subject,
        status: "queued",
        dedupeKey,
        orderId: input.orderId,
        context: { intendedRecipient, demo, attachments: input.attachments?.length ?? 0 },
      })
      .onConflictDoNothing({ target: emailLog.dedupeKey })
      .returning({ id: emailLog.id })
    if (!row) return { ok: true, skipped: "duplicate", deliveredTo: recipient, subject }
    logId = row.id
  } catch {
    // Without a database the message still goes out; it is simply not logged.
  }

  if (!isMailConfigured()) {
    await markLog(logId, "skipped", { error: "No e-mail provider is configured." })
    return { ok: false, skipped: "unconfigured", error: "No e-mail provider is configured." }
  }

  const result = await sendMail({
    to: recipient,
    subject,
    text: prepared.text,
    html: prepared.html,
    attachments: input.attachments,
  })

  await markLog(logId, result.ok ? "sent" : "failed", {
    messageId: result.messageId,
    error: result.error,
  })

  return {
    ok: result.ok,
    messageId: result.messageId,
    error: result.error,
    deliveredTo: recipient,
    subject,
  }
}

async function markLog(
  id: string | null,
  status: "sent" | "failed" | "skipped",
  detail: { messageId?: string; error?: string }
): Promise<void> {
  if (!id) return
  try {
    await getDb()
      .update(emailLog)
      .set({
        status,
        providerMessageId: detail.messageId ?? "",
        error: detail.error ?? "",
        attempts: 1,
        sentAt: status === "sent" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(emailLog.id, id))
  } catch {
    // The delivery already happened; failing to record it must not undo it.
  }
}

/**
 * Writes the catalogue's defaults into the database for any template that has
 * no row yet. Idempotent, and never overwrites an administrator's wording.
 */
export async function ensureEmailTemplates(): Promise<number> {
  const db = getDb()
  const existing = await db.select({ key: emailTemplates.key }).from(emailTemplates)
  const known = new Set(existing.map((row) => row.key))
  const missing = EMAIL_TEMPLATES.filter((template) => !known.has(template.key))
  if (missing.length === 0) return 0
  await db.insert(emailTemplates).values(
    missing.map((template) => ({
      key: template.key,
      name: template.name,
      description: template.description,
      subject: template.subject,
      preheader: template.preheader,
      heading: template.heading,
      body: template.body,
      ctaLabel: template.ctaLabel,
      ctaPath: template.ctaPath,
      enabled: true,
      internal: template.audience === "admin",
    }))
  )
  return missing.length
}

/** Placeholders used by a piece of copy that the template does not define. */
export function unknownPlaceholders(copy: string, definition: EmailTemplateDefinition): string[] {
  const allowed = new Set([...definition.placeholders, "action_url", "order_token"])
  return placeholdersUsed(copy).filter((name) => !allowed.has(name))
}
