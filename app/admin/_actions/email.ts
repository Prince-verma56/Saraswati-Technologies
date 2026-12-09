"use server"

import { z } from "zod"
import { EMAIL_TEMPLATE_KEYS } from "@/lib/email/catalogue"
import { adminAction } from "@/lib/server/auth/guards"
import { previewTemplateForAdmin, sendTestEmail, setTemplateEnabled, updateTemplate } from "@/lib/server/services/email-admin-service"

/**
 * The e-mail test runner and template editor.
 *
 * Every action is behind an administrator permission. Nothing here reveals the
 * SMTP credentials, and a test send always goes to an address the
 * administrator types — never to a customer list.
 */

const keySchema = z.object({ key: z.enum(EMAIL_TEMPLATE_KEYS as [string, ...string[]]) })

export async function previewEmailAction(input: unknown) {
  return adminAction<typeof keySchema, { subject: string; html: string; text: string }>(
    { permission: "email.view", schema: keySchema, input },
    async ({ data }) => ({ ok: true, data: await previewTemplateForAdmin(data.key) })
  )
}

const sendSchema = keySchema.extend({
  to: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid e-mail address.")),
  attachInvoice: z.boolean().default(false),
})

export async function sendTestEmailAction(input: unknown) {
  return adminAction<typeof sendSchema, { deliveredTo: string; subject: string }>(
    { permission: "email.manage", schema: sendSchema, input },
    async ({ admin, data }) => {
      const result = await sendTestEmail(admin, data.key, data.to, data.attachInvoice)
      if (!result.ok) return { ok: false, error: result.error ?? "The message could not be sent." }
      return {
        ok: true,
        message: `Test message sent to ${result.deliveredTo}.`,
        data: { deliveredTo: result.deliveredTo ?? data.to, subject: result.subject ?? "" },
      }
    }
  )
}

const editSchema = keySchema.extend({
  subject: z.string().trim().min(3, "Enter a subject.").max(200),
  preheader: z.string().trim().max(200),
  heading: z.string().trim().min(2, "Enter a heading.").max(200),
  body: z.string().trim().min(10, "Enter the message body.").max(4000),
  ctaLabel: z.string().trim().max(60),
  ctaPath: z.string().trim().max(200),
})

export async function updateEmailTemplateAction(input: unknown) {
  return adminAction({ permission: "email.edit", schema: editSchema, input }, async ({ admin, data }) => {
    await updateTemplate(admin, data)
    return { ok: true, message: "Template saved." }
  })
}

const toggleSchema = keySchema.extend({ enabled: z.boolean() })

export async function toggleEmailTemplateAction(input: unknown) {
  return adminAction({ permission: "email.edit", schema: toggleSchema, input }, async ({ admin, data }) => {
    await setTemplateEnabled(admin, data.key, data.enabled)
    return { ok: true, message: data.enabled ? "Notification enabled." : "Notification disabled." }
  })
}
