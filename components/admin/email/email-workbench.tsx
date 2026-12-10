"use client"

import * as React from "react"
import { AlertTriangle, Eye, Mail, Paperclip, Save, Send } from "lucide-react"
import {
  previewEmailAction,
  sendTestEmailAction,
  toggleEmailTemplateAction,
  updateEmailTemplateAction,
} from "@/app/admin/_actions/email"
import type { DeliveryLogRow, EmailTemplateRow } from "@/lib/server/services/email-admin-service"
import { Button } from "@/components/ui/button"
import { FormError, SwitchField, TextAreaField, TextField } from "../ui/fields"
import { Badge, EmptyState, Panel } from "../ui/primitives"
import { useAdminAction } from "../ui/use-admin-action"

const STATUS_TONES: Record<string, "green" | "amber" | "red" | "neutral"> = {
  sent: "green",
  queued: "amber",
  skipped: "neutral",
  failed: "red",
}

/**
 * The e-mail workbench: list, edit, preview, test, and the delivery log.
 *
 * The preview is rendered by the same function that renders a real send, so
 * what an administrator approves here is what a customer receives. Credentials
 * never reach this component — only whether delivery is configured.
 */
export function EmailWorkbench({
  templates,
  log,
  status,
  canEdit,
  canSend,
}: {
  templates: EmailTemplateRow[]
  log: DeliveryLogRow[]
  status: { configured: boolean; demoMode: boolean; demoRecipient: string }
  canEdit: boolean
  canSend: boolean
}) {
  const [selectedKey, setSelectedKey] = React.useState(templates[0]?.key ?? "")
  const [draft, setDraft] = React.useState<EmailTemplateRow | null>(templates[0] ?? null)
  const [preview, setPreview] = React.useState<{ subject: string; html: string } | null>(null)
  // The redesign is responsive, so the preview can be checked at both widths
  // without sending anything to a phone first.
  const [previewWidth, setPreviewWidth] = React.useState<"desktop" | "mobile">("desktop")
  const [testTo, setTestTo] = React.useState(status.demoRecipient)
  const [attachInvoice, setAttachInvoice] = React.useState(false)
  const { run, pending, fieldErrors, formError } = useAdminAction()

  const selected = templates.find((template) => template.key === selectedKey) ?? null

  const select = (key: string) => {
    setSelectedKey(key)
    setDraft(templates.find((template) => template.key === key) ?? null)
    setPreview(null)
  }

  const patch = (next: Partial<EmailTemplateRow>) => setDraft((current) => (current ? { ...current, ...next } : current))

  return (
    <div className="space-y-6">
      {!status.configured && (
        <p className="flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-50/70 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            No e-mail provider is configured, so nothing can be delivered. Set <code>MAIL_PROVIDER</code> and the SMTP
            variables in the environment. Values are never shown here.
          </span>
        </p>
      )}
      {status.demoMode && (
        <p className="flex items-start gap-2.5 rounded-xl border border-blue-400/40 bg-blue-50/70 px-4 py-3 text-[13px] leading-relaxed text-blue-900">
          <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">Demo mode is on.</strong> Every outgoing message — including automatic ones —
            is redirected to <strong className="font-semibold">{status.demoRecipient}</strong>, prefixed <code>[DEMO]</code>,
            and marked as a simulation. No customer can be contacted.
          </span>
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        {/* ── The catalogue ──────────────────────────────────────────── */}
        <Panel title="Messages" description={`${templates.length} templates.`}>
          <ul className="-mx-2 divide-y divide-[#eceff6]">
            {templates.map((template) => {
              const active = template.key === selectedKey
              return (
                <li key={template.key}>
                  <button
                    type="button"
                    onClick={() => select(template.key)}
                    aria-current={active ? "true" : undefined}
                    className={`flex w-full flex-col gap-1 rounded-lg px-2 py-2.5 text-left transition-colors ${
                      active ? "bg-[#eef4ff]" : "hover:bg-[#f7f9fd]"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-ink">{template.name}</span>
                      {!template.enabled && <Badge tone="neutral">Off</Badge>}
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={template.audience === "admin" ? "blue" : "green"} dot={false}>
                        {template.audience === "admin" ? "Team" : "Customer"}
                      </Badge>
                      {template.attachesInvoice && (
                        <Badge tone="amber" dot={false}>
                          PDF
                        </Badge>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>

        {/* ── The selected message ───────────────────────────────────── */}
        <div className="min-w-0 space-y-6">
          {selected && draft ? (
            <>
              <Panel
                title={selected.name}
                description={selected.description}
                actions={
                  <SwitchField
                    label="Enabled"
                    description=""
                    checked={selected.enabled}
                    onCheckedChange={(enabled) =>
                      void run(() => toggleEmailTemplateAction({ key: selected.key, enabled }))
                    }
                  />
                }
              >
                <fieldset disabled={!canEdit || pending} className="grid gap-5">
                  <FormError message={formError} />

                  <TextField
                    label="Subject"
                    value={draft.subject}
                    onValueChange={(subject) => patch({ subject })}
                    maxLength={200}
                    error={fieldErrors.subject?.[0]}
                  />
                  <TextField
                    label="Preview text"
                    value={draft.preheader}
                    onValueChange={(preheader) => patch({ preheader })}
                    maxLength={200}
                    hint="The short line some clients show beside the subject."
                  />
                  <TextField
                    label="Heading"
                    value={draft.heading}
                    onValueChange={(heading) => patch({ heading })}
                    maxLength={200}
                    error={fieldErrors.heading?.[0]}
                  />
                  <TextAreaField
                    label="Body"
                    value={draft.body}
                    onValueChange={(body) => patch({ body })}
                    maxLength={4000}
                    rows={9}
                    error={fieldErrors.body?.[0]}
                    hint="Blank lines separate paragraphs. Placeholders are substituted, never executed."
                  />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <TextField
                      label="Button label"
                      value={draft.ctaLabel}
                      onValueChange={(ctaLabel) => patch({ ctaLabel })}
                      maxLength={60}
                      hint="Leave empty for no button."
                    />
                    <TextField
                      label="Button destination"
                      value={draft.ctaPath}
                      onValueChange={(ctaPath) => patch({ ctaPath })}
                      maxLength={200}
                      hint="A site path, or a placeholder such as {{action_url}}."
                    />
                  </div>

                  <div>
                    <p className="text-[12.5px] font-semibold text-ink">Placeholders this message supplies</p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {selected.placeholders.map((name) => (
                        <code
                          key={name}
                          className="rounded bg-[#eef4ff] px-1.5 py-0.5 font-mono text-[11px] text-[#2b4b96]"
                        >{`{{${name}}}`}</code>
                      ))}
                    </p>
                    <p className="mt-2 text-[12px] text-muted-foreground">
                      Anything else is rejected on save, so a message can never render a value nothing will fill.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      className="rounded-lg"
                      disabled={!canEdit || pending}
                      onClick={() =>
                        void run(() =>
                          updateEmailTemplateAction({
                            key: draft.key,
                            subject: draft.subject,
                            preheader: draft.preheader,
                            heading: draft.heading,
                            body: draft.body,
                            ctaLabel: draft.ctaLabel,
                            ctaPath: draft.ctaPath,
                          })
                        )
                      }
                    >
                      <Save className="size-4" /> Save template
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-lg"
                      disabled={pending}
                      onClick={() =>
                        void run(() => previewEmailAction({ key: selected.key }), {
                          refresh: false,
                          onSuccess: (data) => data && setPreview({ subject: data.subject, html: data.html }),
                        })
                      }
                    >
                      <Eye className="size-4" /> Preview
                    </Button>
                  </div>
                </fieldset>
              </Panel>

              {/* ── Test send ────────────────────────────────────────── */}
              <Panel
                title="Send a test"
                description="Renders this message with sample data and delivers it to the address you choose. No order is created and no payment is taken."
              >
                <fieldset disabled={!canSend || pending} className="grid gap-4">
                  <TextField
                    label="Send to"
                    type="email"
                    value={testTo}
                    onValueChange={setTestTo}
                    error={fieldErrors.to?.[0]}
                    hint={
                      status.demoMode
                        ? `Demo mode will redirect it to ${status.demoRecipient} whatever you type.`
                        : "An address you control. Never a customer list."
                    }
                  />
                  <SwitchField
                    label="Attach the demo invoice PDF"
                    description="A watermarked demo document — never a real tax invoice."
                    checked={attachInvoice || selected.attachesInvoice}
                    onCheckedChange={setAttachInvoice}
                  />
                  <div>
                    <Button
                      className="rounded-lg"
                      disabled={!canSend || pending || !status.configured}
                      onClick={() =>
                        void run(() =>
                          sendTestEmailAction({ key: selected.key, to: testTo, attachInvoice })
                        )
                      }
                    >
                      {selected.attachesInvoice || attachInvoice ? <Paperclip className="size-4" /> : <Send className="size-4" />}
                      Send test message
                    </Button>
                  </div>
                </fieldset>
              </Panel>

              {preview && (
                <Panel title="Preview" description={`Subject: ${preview.subject}`}>
                  <div className="mb-3 flex items-center gap-1.5">
                    {(["desktop", "mobile"] as const).map((width) => (
                      <button
                        key={width}
                        type="button"
                        onClick={() => setPreviewWidth(width)}
                        aria-pressed={previewWidth === width}
                        className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          previewWidth === width
                            ? "border-[#c9dcff] bg-[#eef4ff] text-[#12328f]"
                            : "border-[#e3e8f2] bg-white text-muted-foreground hover:text-ink"
                        }`}
                      >
                        {width === "desktop" ? "Desktop" : "Mobile (390px)"}
                      </button>
                    ))}
                  </div>
                  {/* Sandboxed: the preview is rendered markup, so it is shown
                      without scripts and without access to this page. */}
                  <div className="flex justify-center rounded-xl bg-[#eef2fa] p-3">
                    <iframe
                      title="E-mail preview"
                      sandbox=""
                      srcDoc={preview.html}
                      style={previewWidth === "mobile" ? { width: 390 } : undefined}
                      className={`h-[680px] rounded-lg border border-[#e3e8f2] bg-white ${
                        previewWidth === "mobile" ? "shrink-0" : "w-full"
                      }`}
                    />
                  </div>
                </Panel>
              )}
            </>
          ) : (
            <Panel title="Messages">
              <EmptyState title="No templates" description="The catalogue is empty." />
            </Panel>
          )}
        </div>
      </div>

      {/* ── Delivery log ─────────────────────────────────────────────── */}
      <Panel title="Delivery log" description="The most recent attempts. Message bodies are never stored.">
        {log.length === 0 ? (
          <EmptyState title="Nothing sent yet" description="Send a test message and it will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#eceff6] text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">When</th>
                  <th className="py-2 pr-3 font-semibold">Template</th>
                  <th className="py-2 pr-3 font-semibold">To</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f4fa]">
                {log.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 tabular-nums text-muted-foreground">
                      {new Date(row.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11.5px] text-ink">{row.templateKey}</td>
                    <td className="py-2 pr-3 text-ink">{row.toEmail}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={STATUS_TONES[row.status] ?? "neutral"}>{row.status}</Badge>
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {row.error ? (
                        <span className="text-destructive">{row.error}</span>
                      ) : (
                        <span className="font-mono text-[11px]">{row.providerMessageId || "—"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
