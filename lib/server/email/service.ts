import "server-only"
import { and, eq, isNull } from "drizzle-orm"
import { EMAIL_TEMPLATES, templateDefinition, type EmailTemplateDefinition } from "@/lib/email/catalogue"
import { getDb } from "../db/client"
import { emailLog, emailTemplates } from "../db/schema"
import { getEnv } from "../env"
import { demoRecipient, emailDemoMode, isMailConfigured, sendMail, type MailAttachment } from "../mail"
import { readCompanySettings } from "../services/settings-service"
import { brandLogoAttachment, BRAND_LOGO_SRC, resolveEmailImages } from "./brand"
import {
  placeholdersUsed,
  renderEmail,
  substitute,
  type EmailMetaItem,
  type EmailProductCard,
  type EmailSummary,
} from "./render"

/**
 * The one way the application sends a transactional e-mail.
 *
 * Everything funnels through `sendTemplate`, which is where three guarantees
 * live — and the reason they are here and not in the templates:
 *
 *  1. **The demo recipient override.** With `EMAIL_DEMO_MODE=true` every
 *     message goes to the test inbox instead of the person it names. The
 *     redirect itself is enforced one layer down, in `sendMail`, so that the
 *     non-templated senders cannot miss it; what happens here is the visible
 *     half — the "[DEMO]" subject, the simulation banner, and a log row that
 *     records both the real intent and where the message actually went.
 *  2. **De-duplication.** Each send carries a `dedupeKey`, held by a unique
 *     index. A retried webhook or a double submit cannot produce a second
 *     "payment received" message.
 *  3. **The delivery log.** Every attempt is recorded with its outcome, so a
 *     failure is visible in the admin panel instead of vanishing.
 */

/**
 * The structured part of a message: the facts, the systems and the money.
 *
 * Kept apart from the `{{placeholders}}` an administrator can edit, because
 * these are rendered by the design system rather than substituted into prose.
 * An administrator can reword the covering paragraph; they cannot reformat a
 * tax breakdown into something misleading.
 */
export interface EmailContent {
  meta?: EmailMetaItem[]
  products?: EmailProductCard[]
  summary?: EmailSummary
}

export interface SendTemplateInput {
  key: string
  to: string
  /** Values for the template's {{placeholders}}. */
  data?: Record<string, string>
  /** The systems, the facts and the pricing, rendered as cards and a summary. */
  content?: EmailContent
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

// Re-exported so callers of the template service need only one import, and so
// there is exactly one definition of each: the gate in `lib/server/mail.ts`.
export { demoRecipient, emailDemoMode }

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
  options: {
    content?: EmailContent
    demoNotice?: string
    redirectedFrom?: string
    /** Where the header mark loads from. Defaults to the inline attachment. */
    logoSrc?: string
  } = {}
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
    eyebrow: definition.eyebrow ? substitute(definition.eyebrow, values, false) : undefined,
    heading: substitute(stored?.heading ?? definition.heading, values, false),
    body: substitute(stored?.body ?? definition.body, values, false),
    ctaLabel: substitute(stored?.ctaLabel ?? definition.ctaLabel, values, false),
    ctaUrl,
    // Tone and badges come from the catalogue, never from stored copy: the
    // colour of a "payment failed" notice is not an editorial decision.
    tone: definition.tone,
    badges: definition.badges?.map((badge) => ({ label: substitute(badge.label, values, false), tone: badge.tone })),
    meta: options.content?.meta,
    products: options.content?.products,
    summary: options.content?.summary,
    demoNotice: options.demoNotice,
    redirectedFrom: options.redirectedFrom,
    logoSrc: options.logoSrc ?? BRAND_LOGO_SRC,
    company: {
      name: values.company_name,
      descriptor: company?.descriptor || undefined,
      address: company?.address || undefined,
      phone: company?.primaryPhone || undefined,
      businessHours: company?.businessHours || undefined,
      supportEmail: company?.supportEmail ?? "support@saraswatitechnologies.in",
      siteUrl,
    },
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

  // Product images become inline attachments (or absolute links, or nothing)
  // before anything is rendered, so the HTML only ever contains a source that
  // will resolve in the reader's client. The brand mark travels the same way,
  // which is why the header renders in a client that blocks remote images.
  const [images, logo] = await Promise.all([
    resolveEmailImages(input.content?.products ?? []),
    brandLogoAttachment(),
  ])
  const content = input.content ? { ...input.content, products: images.items } : undefined
  const inlineImages = (logo ? 1 : 0) + images.attachments.length

  const prepared = await prepareTemplate(input.key, input.data ?? {}, {
    content,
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
        // Counted separately: "documents" is what a person would call an
        // attachment, "inlineImages" is the brand mark and the thumbnails the
        // layout depends on. One number for both would make a support question
        // about a missing invoice harder to answer, not easier.
        context: {
          intendedRecipient,
          demo,
          documents: input.attachments?.length ?? 0,
          inlineImages,
        },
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
    attachments: [...(logo ? [logo] : []), ...images.attachments, ...(input.attachments ?? [])],
    // The banner and the "[DEMO]" prefix are already rendered above; the gate
    // in `sendMail` still re-checks the recipient.
    demoLabelled: demo,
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

function catalogueValues(template: EmailTemplateDefinition) {
  return {
    key: template.key,
    name: template.name,
    description: template.description,
    subject: template.subject,
    preheader: template.preheader,
    heading: template.heading,
    body: template.body,
    ctaLabel: template.ctaLabel,
    ctaPath: template.ctaPath,
    internal: template.audience === "admin",
  }
}

/**
 * Brings the stored templates in line with the catalogue.
 *
 * A missing template is inserted. A template that exists but that **no
 * administrator has ever edited** — `updatedById` is still null, so its text
 * is the seed this function wrote — is refreshed from the catalogue, because
 * otherwise a wording change in the code would never reach an environment
 * that had been seeded once. An edited row is left exactly as it is: whoever
 * wrote that copy meant it, and silently replacing it would be worse than a
 * stale default.
 *
 * `enabled` is never touched on an existing row: switching a notification off
 * is a deliberate act, and a deployment must not switch it back on.
 */
export async function ensureEmailTemplates(): Promise<number> {
  const db = getDb()
  const existing = await db
    .select({ key: emailTemplates.key, updatedById: emailTemplates.updatedById })
    .from(emailTemplates)
  const known = new Map(existing.map((row) => [row.key, row]))

  const missing = EMAIL_TEMPLATES.filter((template) => !known.has(template.key))
  if (missing.length > 0) {
    await db.insert(emailTemplates).values(missing.map((template) => ({ ...catalogueValues(template), enabled: true })))
  }

  const refreshable = EMAIL_TEMPLATES.filter((template) => known.get(template.key)?.updatedById === null)
  for (const template of refreshable) {
    await db
      .update(emailTemplates)
      .set({ ...catalogueValues(template), updatedAt: new Date() })
      .where(and(eq(emailTemplates.key, template.key), isNull(emailTemplates.updatedById)))
  }

  return missing.length + refreshable.length
}

/** Placeholders used by a piece of copy that the template does not define. */
export function unknownPlaceholders(copy: string, definition: EmailTemplateDefinition): string[] {
  const allowed = new Set([...definition.placeholders, "action_url", "order_token"])
  return placeholdersUsed(copy).filter((name) => !allowed.has(name))
}
