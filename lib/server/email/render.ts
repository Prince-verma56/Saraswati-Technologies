import "server-only"

/**
 * Renders a stored template into a branded HTML message and its plain-text
 * alternative.
 *
 * Substitution only: `{{name}}` is replaced with an HTML-escaped value and
 * nothing is ever evaluated, so a template an administrator edits cannot
 * execute anything or inject markup. An unknown placeholder is left visible
 * as `{{name}}` rather than silently becoming an empty space, because a
 * missing figure in an invoice e-mail should be obvious.
 *
 * The layout is table-based with inline styles — the only thing that renders
 * consistently across Outlook, Gmail and Apple Mail — in the site's own
 * palette: deep navy type, blue-to-cyan accent, light icy surface.
 */

export interface RenderInput {
  subject: string
  preheader: string
  heading: string
  body: string
  ctaLabel: string
  ctaUrl: string
  /** Key/value rows shown as a detail table, e.g. order lines. */
  rows?: { label: string; value: string }[]
  /** Shown above the heading when this is a rehearsal. */
  demoNotice?: string
  /** Who the message was really for, when it has been redirected. */
  redirectedFrom?: string
  companyName: string
  siteUrl: string
  supportEmail: string
}

export interface RenderedEmail {
  subject: string
  html: string
  text: string
}

const PALETTE = {
  ink: "#0b1b3d",
  body: "#44506b",
  muted: "#7a86a1",
  line: "#dfe7f6",
  surface: "#f4f7fd",
  accentFrom: "#2190f7",
  accentTo: "#12328f",
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/**
 * Replaces `{{name}}` with the escaped value. Values are escaped at
 * substitution time, so a customer called `<script>` is text, not markup.
 */
export function substitute(template: string, values: Record<string, string>, escape: boolean): string {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (whole, name: string) => {
    const value = values[name]
    if (value === undefined) return whole
    return escape ? escapeHtml(value) : value
  })
}

/** Which placeholders a piece of copy uses. Used to validate an edit. */
export function placeholdersUsed(template: string): string[] {
  const found = new Set<string>()
  for (const match of template.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi)) found.add(match[1])
  return [...found]
}

function paragraphs(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
}

export function renderEmail(input: RenderInput): RenderedEmail {
  const blocks = paragraphs(input.body)

  const demoBanner = input.demoNotice
    ? `<tr><td style="padding:14px 26px;background:#fff7e6;border-bottom:1px solid #f0d9a8">
<p style="margin:0;font-size:12.5px;line-height:1.55;color:#7a5200">
<strong style="font-weight:700">Demo message.</strong> ${escapeHtml(input.demoNotice)}</p></td></tr>`
    : ""

  const redirected = input.redirectedFrom
    ? `<tr><td style="padding:12px 26px;background:#eef4ff;border-bottom:1px solid ${PALETTE.line}">
<p style="margin:0;font-size:12px;line-height:1.5;color:#2b4b96">
Originally addressed to <strong style="font-weight:700">${escapeHtml(input.redirectedFrom)}</strong> — redirected to this test inbox.</p></td></tr>`
    : ""

  const rowsHtml =
    input.rows && input.rows.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px;border:1px solid ${PALETTE.line};border-radius:12px;border-collapse:separate;overflow:hidden">
${input.rows
  .map(
    (row, index) =>
      `<tr${index % 2 === 1 ? ` style="background:${PALETTE.surface}"` : ""}>
<td style="padding:10px 14px;font-size:12.5px;color:${PALETTE.muted};border-bottom:1px solid ${PALETTE.line}">${escapeHtml(row.label)}</td>
<td style="padding:10px 14px;font-size:12.5px;font-weight:600;color:${PALETTE.ink};text-align:right;border-bottom:1px solid ${PALETTE.line}">${escapeHtml(row.value)}</td>
</tr>`
  )
  .join("\n")}
</table>`
      : ""

  const cta =
    input.ctaLabel && input.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px">
<tr><td style="border-radius:999px;background:linear-gradient(135deg,${PALETTE.accentFrom},${PALETTE.accentTo})">
<a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(input.ctaLabel)}</a>
</td></tr></table>`
      : ""

  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(input.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${PALETTE.surface};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PALETTE.surface}">
<tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${PALETTE.line};border-radius:18px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">

<tr><td style="padding:20px 26px;background:linear-gradient(135deg,${PALETTE.accentFrom},${PALETTE.accentTo})">
<span style="font-size:16px;font-weight:700;color:#ffffff;letter-spacing:-0.01em">${escapeHtml(input.companyName)}</span>
</td></tr>
${demoBanner}${redirected}
<tr><td style="padding:26px">
<h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:700;color:${PALETTE.ink};letter-spacing:-0.02em">${escapeHtml(input.heading)}</h1>
${blocks
  .map(
    (block) =>
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:${PALETTE.body}">${escapeHtml(block).replace(/\n/g, "<br>")}</p>`
  )
  .join("\n")}
${rowsHtml}
${cta}
</td></tr>

<tr><td style="padding:18px 26px;background:${PALETTE.surface};border-top:1px solid ${PALETTE.line}">
<p style="margin:0 0 6px;font-size:12px;line-height:1.55;color:${PALETTE.muted}">
${escapeHtml(input.companyName)} · <a href="${escapeHtml(input.siteUrl)}" style="color:#2b4b96;text-decoration:none">${escapeHtml(input.siteUrl.replace(/^https?:\/\//, ""))}</a>
</p>
<p style="margin:0;font-size:12px;line-height:1.55;color:${PALETTE.muted}">
Questions? Reply to this message or write to <a href="mailto:${escapeHtml(input.supportEmail)}" style="color:#2b4b96;text-decoration:none">${escapeHtml(input.supportEmail)}</a>.
</p>
</td></tr>

</table>
</td></tr></table>
</body></html>`

  const text = [
    input.demoNotice ? `[DEMO] ${input.demoNotice}` : "",
    input.redirectedFrom ? `Originally addressed to ${input.redirectedFrom} — redirected to this test inbox.` : "",
    input.demoNotice || input.redirectedFrom ? "" : "",
    input.heading,
    "",
    ...blocks,
    ...(input.rows && input.rows.length > 0 ? ["", ...input.rows.map((row) => `${row.label}: ${row.value}`)] : []),
    ...(input.ctaLabel && input.ctaUrl ? ["", `${input.ctaLabel}: ${input.ctaUrl}`] : []),
    "",
    "—",
    `${input.companyName} · ${input.siteUrl}`,
    `Questions? Write to ${input.supportEmail}.`,
  ]
    .filter((line, index, all) => !(line === "" && all[index - 1] === ""))
    .join("\n")
    .trim()

  return { subject: input.subject, html, text }
}
