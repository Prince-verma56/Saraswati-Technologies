import "server-only"
import { desc, eq } from "drizzle-orm"
import { EMAIL_TEMPLATES, templateDefinition } from "@/lib/email/catalogue"
import { recordAudit } from "../audit"
import { getDb } from "../db/client"
import { emailLog, emailTemplates } from "../db/schema"
import { ActionError } from "../errors"
import { demoRecipient, emailDemoMode, isMailConfigured } from "../mail"
import { BRAND_LOGO_PUBLIC_PATH } from "../email/brand"
import { demoContentFor, demoInvoiceSnapshot, demoPlaceholders } from "../email/samples"
import { ensureEmailTemplates, prepareTemplate, sendTemplate, unknownPlaceholders } from "../email/service"
import { renderInvoicePdf } from "../invoice/pdf"
import { readBusinessIdentity, readCompanySettings } from "./settings-service"
import type { AdminContext } from "../auth/guards"

/**
 * The admin side of transactional e-mail: the template list, previews, test
 * sends and the delivery log.
 *
 * A preview renders exactly what a send would produce, through the same
 * function, so what an administrator approves is what a customer receives.
 */

export interface EmailTemplateRow {
  key: string
  name: string
  description: string
  audience: "customer" | "admin"
  subject: string
  preheader: string
  heading: string
  body: string
  ctaLabel: string
  ctaPath: string
  enabled: boolean
  attachesInvoice: boolean
  placeholders: string[]
  /** True once an administrator has edited the catalogue default. */
  stored: boolean
  updatedAt: string | null
}

export async function listEmailTemplates(): Promise<EmailTemplateRow[]> {
  await ensureEmailTemplates().catch(() => 0)
  const rows = await getDb().select().from(emailTemplates)
  const byKey = new Map(rows.map((row) => [row.key, row]))

  return EMAIL_TEMPLATES.map((definition) => {
    const stored = byKey.get(definition.key)
    return {
      key: definition.key,
      name: definition.name,
      description: definition.description,
      audience: definition.audience,
      subject: stored?.subject ?? definition.subject,
      preheader: stored?.preheader ?? definition.preheader,
      heading: stored?.heading ?? definition.heading,
      body: stored?.body ?? definition.body,
      ctaLabel: stored?.ctaLabel ?? definition.ctaLabel,
      ctaPath: stored?.ctaPath ?? definition.ctaPath,
      enabled: stored?.enabled ?? true,
      attachesInvoice: Boolean(definition.attachesInvoice),
      placeholders: definition.placeholders,
      stored: Boolean(stored),
      updatedAt: stored?.updatedAt.toISOString() ?? null,
    }
  })
}

/**
 * Renders a template against the demo data, without sending anything.
 *
 * It goes through `prepareTemplate`, the same function a real send uses, so
 * the preview is the message — product cards, chips, pricing summary, status
 * badges, footer and all — rather than a sketch of it. The only difference is
 * the brand mark: a real send carries it as an inline attachment, which a
 * browser cannot resolve, so the preview points at the same file on the site.
 */
export async function previewTemplateForAdmin(key: string) {
  const definition = templateDefinition(key)
  if (!definition) throw new ActionError("not_found", "That template does not exist.")
  const prepared = await prepareTemplate(key, demoPlaceholders(), {
    content: orderContentFor(definition),
    demoNotice: "Preview rendered with sample data. No message has been sent.",
    logoSrc: BRAND_LOGO_PUBLIC_PATH,
  })
  if (!prepared) throw new ActionError("not_found", "That template does not exist.")
  return { subject: prepared.subject, html: prepared.html, text: prepared.text }
}

/** The sample content, for the templates that show an order or a request. */
function orderContentFor(definition: { showsOrder?: boolean; key: string; audience: string }) {
  return demoContentFor(definition)
}

/** Sends one template to an address the administrator typed. */
export async function sendTestEmail(admin: AdminContext, key: string, to: string, attachInvoice: boolean) {
  if (!isMailConfigured()) {
    throw new ActionError("invalid", "No e-mail provider is configured. Set MAIL_PROVIDER and the SMTP variables.")
  }
  const definition = templateDefinition(key)
  if (!definition) throw new ActionError("not_found", "That template does not exist.")

  let attachments
  if (attachInvoice || definition.attachesInvoice) {
    const [company, identity] = await Promise.all([
      readCompanySettings().catch(() => null),
      readBusinessIdentity().catch(() => null),
    ])
    const bytes = await renderInvoicePdf(
      demoInvoiceSnapshot({
        name: company?.companyName ?? "Saraswati Technologies",
        addressLines: (company?.address ?? "").split(/,\s*/).filter(Boolean),
        gstin: identity?.gstin || undefined,
        email: company?.supportEmail,
        phone: company?.primaryPhone,
      })
    )
    attachments = [
      {
        filename: "DEMO-INVOICE-NOT-A-TAX-INVOICE.pdf",
        content: Buffer.from(bytes),
        contentType: "application/pdf",
      },
    ]
  }

  const result = await sendTemplate({
    key,
    to,
    data: demoPlaceholders(),
    content: orderContentFor(definition),
    attachments,
    demoNotice: "Test message sent from the admin panel with sample data. No order exists and no payment was taken.",
    // A test send is always allowed through, however many times it is repeated.
    dedupeKey: `admin-test:${key}:${admin.user.id}:${Date.now()}`,
  })

  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "email.test_sent",
    entityType: "email_template",
    entityId: key,
    // The recipient is an address the administrator typed, so it is recorded;
    // the message body never is.
    summary: `Sent a test "${definition.name}" to ${result.deliveredTo ?? to}`,
    metadata: { key, ok: result.ok },
  })

  return result
}

export async function updateTemplate(
  admin: AdminContext,
  data: { key: string; subject: string; preheader: string; heading: string; body: string; ctaLabel: string; ctaPath: string }
): Promise<void> {
  const definition = templateDefinition(data.key)
  if (!definition) throw new ActionError("not_found", "That template does not exist.")

  // An edit may only use placeholders the template actually supplies, so a
  // saved message can never render `{{total}}` that nothing will fill.
  const unknown = [
    ...unknownPlaceholders(data.subject, definition),
    ...unknownPlaceholders(data.body, definition),
    ...unknownPlaceholders(data.heading, definition),
    ...unknownPlaceholders(data.ctaPath, definition),
  ]
  if (unknown.length > 0) {
    throw new ActionError("invalid", `Unknown placeholder: ${[...new Set(unknown)].map((name) => `{{${name}}}`).join(", ")}`, {
      body: [`This template does not supply ${[...new Set(unknown)].map((name) => `{{${name}}}`).join(", ")}.`],
    })
  }

  await ensureEmailTemplates().catch(() => 0)
  await getDb()
    .update(emailTemplates)
    .set({
      subject: data.subject,
      preheader: data.preheader,
      heading: data.heading,
      body: data.body,
      ctaLabel: data.ctaLabel,
      ctaPath: data.ctaPath,
      updatedById: admin.user.id,
      updatedAt: new Date(),
    })
    .where(eq(emailTemplates.key, data.key))

  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "email.template_updated",
    entityType: "email_template",
    entityId: data.key,
    summary: `Edited the "${definition.name}" e-mail template`,
    metadata: { key: data.key },
  })
}

export async function setTemplateEnabled(admin: AdminContext, key: string, enabled: boolean): Promise<void> {
  const definition = templateDefinition(key)
  if (!definition) throw new ActionError("not_found", "That template does not exist.")
  await ensureEmailTemplates().catch(() => 0)
  await getDb().update(emailTemplates).set({ enabled, updatedById: admin.user.id, updatedAt: new Date() }).where(eq(emailTemplates.key, key))
  await recordAudit(getDb(), {
    actor: admin.actor,
    action: "email.template_toggled",
    entityType: "email_template",
    entityId: key,
    summary: `${enabled ? "Enabled" : "Disabled"} the "${definition.name}" notification`,
    metadata: { key, enabled },
  })
}

export interface DeliveryLogRow {
  id: string
  templateKey: string
  toEmail: string
  subject: string
  status: string
  error: string
  providerMessageId: string
  createdAt: string
  sentAt: string | null
}

/** The most recent delivery attempts, for the admin log. */
export async function listDeliveryLog(limit = 50): Promise<DeliveryLogRow[]> {
  const rows = await getDb().select().from(emailLog).orderBy(desc(emailLog.createdAt)).limit(limit)
  return rows.map((row) => ({
    id: row.id,
    templateKey: row.templateKey,
    toEmail: row.toEmail,
    subject: row.subject,
    status: row.status,
    error: row.error,
    providerMessageId: row.providerMessageId,
    createdAt: row.createdAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
  }))
}

/** Whether delivery is configured, for the admin banner. Reveals no secret. */
export function mailStatus(): { configured: boolean; demoMode: boolean; demoRecipient: string } {
  // Read through the same helpers the sender uses, so the banner can never
  // claim live delivery while the gate is redirecting everything.
  return { configured: isMailConfigured(), demoMode: emailDemoMode(), demoRecipient: demoRecipient() }
}
