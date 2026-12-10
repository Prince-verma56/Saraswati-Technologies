import "server-only"

/**
 * The transactional e-mail design system.
 *
 * One renderer produces every message, so a payment confirmation and an
 * administrator invitation are unmistakably the same company. It builds a
 * branded header, a status hero, product cards, a pricing summary, a call to
 * action and a footer of verified company detail — plus the plain-text
 * alternative, which carries the same information rather than an apology for
 * not being HTML.
 *
 * Substitution only: `{{name}}` is replaced with an HTML-escaped value and
 * nothing is ever evaluated, so a template an administrator edits cannot
 * execute anything or inject markup. An unknown placeholder is left visible as
 * `{{name}}` rather than silently becoming an empty space, because a missing
 * figure in an invoice e-mail should be obvious.
 *
 * ## Why it looks like 2003 underneath
 *
 * Tables, inline styles, no flexbox, no grid, no JavaScript. Gmail strips
 * `<head>` styles in some clients, Outlook renders through Word, and Apple Mail
 * does neither. Every rule that matters is inline; the `<style>` block only
 * carries the media queries that improve a small screen, so a client that drops
 * it still renders the desktop layout correctly rather than falling apart.
 *
 * Gradients are always preceded by a flat `background-color`, because Word
 * ignores `background-image` and would otherwise paint white text on white.
 */

export type EmailTone = "brand" | "success" | "pending" | "danger" | "demo"

export interface EmailBadge {
  label: string
  tone: EmailTone
}

/** A key/value fact shown in the compact grid under the hero. */
export interface EmailMetaItem {
  label: string
  value: string
}

/**
 * One purchased or requested system.
 *
 * `imageUrl` must be absolute and publicly reachable or omitted: a `localhost`
 * source is a broken image in everyone's inbox. When it is omitted the card
 * falls back to a branded monogram tile, which is why there is no such thing
 * as a missing-image state here.
 */
export interface EmailProductCard {
  title: string
  description?: string
  category?: string
  imageUrl?: string
  /** Access duration, users, instances — shown as separate chips, never fused. */
  chips: { label: string; value: string }[]
  /** Formatted, or wording such as "On quote". Never a bare number. */
  lineTotal?: string
}

export interface EmailSummaryLine {
  label: string
  value: string
  /** A deduction, shown in green with its own sign already applied. */
  discount?: boolean
}

export interface EmailSummary {
  lines: EmailSummaryLine[]
  total?: { label: string; value: string; note?: string }
}

/** Verified company detail for the footer. Nothing here is invented. */
export interface EmailCompany {
  name: string
  descriptor?: string
  address?: string
  phone?: string
  supportEmail: string
  businessHours?: string
  /** The configured application origin: links resolve against it. */
  siteUrl: string
}

export interface RenderInput {
  subject: string
  preheader: string
  /** Small label above the heading, e.g. "Order ST-ORD-000042". */
  eyebrow?: string
  heading: string
  body: string
  ctaLabel: string
  ctaUrl: string
  /** Secondary link, e.g. "Download the invoice". */
  secondaryCta?: { label: string; url: string }
  tone?: EmailTone
  badges?: EmailBadge[]
  meta?: EmailMetaItem[]
  products?: EmailProductCard[]
  summary?: EmailSummary
  /** Shown above the heading when this is a rehearsal. */
  demoNotice?: string
  /** Who the message was really for, when it has been redirected. */
  redirectedFrom?: string
  company: EmailCompany
  /**
   * Where the brand mark is loaded from: `cid:...` for a real send (the image
   * travels with the message and always renders), a public path for the admin
   * preview, which is read by a browser that can reach the site.
   */
  logoSrc?: string
}

export interface RenderedEmail {
  subject: string
  html: string
  text: string
}

const C = {
  ink: "#0b1b3d",
  inkSoft: "#1d2d52",
  body: "#44506b",
  muted: "#7a86a1",
  faint: "#9aa4bb",
  line: "#e3eaf7",
  lineSoft: "#eef2fb",
  page: "#eef2fa",
  surface: "#f6f9ff",
  card: "#ffffff",
  navy: "#0d1f47",
  navyDeep: "#071431",
  royal: "#1f6feb",
  royalDeep: "#12328f",
  cyan: "#3fc0e0",
  white: "#ffffff",
} as const

const TONES: Record<EmailTone, { fg: string; bg: string; border: string; glyph: string }> = {
  brand: { fg: "#12328f", bg: "#e8f0ff", border: "#c9dcff", glyph: "&#8226;" },
  success: { fg: "#0a6b45", bg: "#e4f6ed", border: "#b7e4ce", glyph: "&#10003;" },
  pending: { fg: "#8a5a00", bg: "#fff3d9", border: "#f3dca6", glyph: "&#8226;&#8226;&#8226;" },
  danger: { fg: "#a32424", bg: "#fdeaea", border: "#f4c4c4", glyph: "&#33;" },
  demo: { fg: "#7a5200", bg: "#fff7e6", border: "#f0d9a8", glyph: "&#9679;" },
}

/**
 * The dark palette.
 *
 * A designed dark mode, not an inversion: surfaces step up from the page
 * rather than being computed from the light values, so the card still reads as
 * raised and the accents keep enough contrast against a dark ground. Light
 * remains the default — every inline style is a light value, and these only
 * apply in a client that both supports `prefers-color-scheme` and is set to
 * dark.
 */
const D = {
  page: "#0a111f",
  card: "#121b2d",
  surface: "#18233a",
  line: "#2a3754",
  ink: "#eef3ff",
  body: "#c2cde6",
  muted: "#93a1c0",
  faint: "#7d8aa8",
  accent: "#6ea4ff",
  link: "#8ab4ff",
} as const

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"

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

/**
 * Two characters for the fallback tile.
 *
 * The leading "SAP" is dropped: it is on every product in the catalogue and
 * would make every tile identical. What is left is read as one token, so
 * "SAP S/4HANA 2025" gives "S4" rather than the "S2" that taking one letter
 * per word would produce.
 */
function monogram(title: string): string {
  const tokens = title
    .replace(/[^a-z0-9]+/gi, " ")
    .split(" ")
    .filter(Boolean)
    .filter((token, index) => !(index === 0 && token.toUpperCase() === "SAP"))
  const first = tokens[0] ?? ""
  if (first.length >= 2) return first.slice(0, 2).toUpperCase()
  const second = tokens[1]?.[0] ?? ""
  return `${first}${second}`.slice(0, 2).toUpperCase() || "ST"
}

/** A flat colour first, then the gradient: Word ignores the second. */
function gradient(from: string, to: string, flat: string): string {
  return `background-color:${flat};background-image:linear-gradient(135deg,${from} 0%,${to} 100%);`
}

function badgePill(badge: EmailBadge): string {
  const tone = TONES[badge.tone]
  return `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border:1px solid ${tone.border};border-radius:999px;background-color:${tone.bg};color:${tone.fg};font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;line-height:1.2;white-space:nowrap">${escapeHtml(badge.label)}</span>`
}

function statusToken(tone: EmailTone): string {
  const t = TONES[tone]
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px"><tr>
<td width="42" height="42" align="center" valign="middle" style="width:42px;height:42px;border-radius:999px;border:1px solid ${t.border};background-color:${t.bg};color:${t.fg};font-family:${FONT};font-size:16px;font-weight:700;line-height:42px;text-align:center">${t.glyph}</td>
</tr></table>`
}

/**
 * The facts grid: two up on a wide screen, one up on a narrow one.
 *
 * Each fact is its own `align="left"` table with a max width, so two sit side
 * by side while there is room and the rest simply wrap underneath when there
 * is not. The reflow is the browser's normal float behaviour, which every
 * client already implements — no media query, and nothing that depends on a
 * `<td>` being turned into a block.
 *
 * That last point is the whole reason this is built this way. A `<td>` given
 * `display:block` inside a row whose siblings are still cells does not stack:
 * each one takes the full table width and the row grows to their sum. Measured
 * here, it made a 390px message lay out at 489px and clipped every card.
 */
function metaGrid(items: EmailMetaItem[]): string {
  if (items.length === 0) return ""

  const cells = items
    .map(
      (item) => `<table role="presentation" align="left" width="100%" cellpadding="0" cellspacing="0" border="0" class="fact" style="width:100%;max-width:272px;margin:0 8px 8px 0">
<tr><td class="surface" bgcolor="${C.surface}" style="padding:12px 14px;border:1px solid ${C.line};border-radius:12px;background-color:${C.surface}">
<div class="faint" style="font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${C.faint};padding-bottom:4px">${escapeHtml(item.label)}</div>
<div class="ink" style="font-family:${FONT};font-size:13.5px;font-weight:600;line-height:1.45;color:${C.ink};word-break:break-word;overflow-wrap:anywhere">${escapeHtml(item.value)}</div>
</td></tr></table>`
    )
    .join("")

  // The clearing row stops the floated tables bleeding into what follows.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 2px"><tr><td>${cells}<div style="clear:both;font-size:0;line-height:0">&nbsp;</div></td></tr></table>`
}

function productThumb(product: EmailProductCard): string {
  if (product.imageUrl) {
    return `<img src="${escapeHtml(product.imageUrl)}" width="76" height="76" alt="${escapeHtml(product.title)}" bgcolor="${C.white}" style="display:block;width:76px;height:76px;border-radius:12px;border:1px solid ${C.line};background-color:${C.white};object-fit:cover" border="0">`
  }
  // The branded fallback. Never a broken image, never an empty box.
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:76px;height:76px"><tr>
<td width="76" height="76" align="center" valign="middle" style="width:76px;height:76px;border-radius:12px;${gradient(C.royal, C.navy, C.royalDeep)}color:${C.white};font-family:${FONT};font-size:19px;font-weight:700;letter-spacing:0.02em;text-align:center;line-height:76px">${escapeHtml(monogram(product.title))}</td>
</tr></table>`
}

function productChips(chips: EmailProductCard["chips"]): string {
  if (chips.length === 0) return ""
  return `<div style="padding-top:10px;font-size:0;line-height:0">${chips
    .map(
      (chip) =>
        `<span class="chip" style="display:inline-block;margin:0 6px 6px 0;padding:5px 10px;border:1px solid ${C.line};border-radius:8px;background-color:${C.surface};font-family:${FONT};font-size:11.5px;line-height:1.3;color:${C.body};white-space:nowrap"><span class="faint" style="color:${C.faint}">${escapeHtml(chip.label)}</span>&nbsp;<strong class="ink" style="color:${C.ink};font-weight:700">${escapeHtml(chip.value)}</strong></span>`
    )
    .join("")}</div>`
}

/**
 * One system.
 *
 * Two columns, not three. The line total used to be its own cell, which meant
 * it had to become a block on a narrow screen — and a `<td>` turned into a
 * block inside a row whose other cells are still cells does not stack, it
 * widens: measured at 618px inside a 390px viewport, clipping every card.
 * Keeping the price inside the details cell removes the third column, the
 * mobile override, and the whole failure mode with them.
 */
function productCard(product: EmailProductCard): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" class="card" style="margin:0 0 12px;border:1px solid ${C.line};border-radius:14px;background-color:${C.card}">
<tr>
<td valign="top" width="76" style="width:76px;padding:14px 0 14px 14px">${productThumb(product)}</td>
<td valign="top" style="padding:14px">
${
  product.category
    ? `<div class="accent" style="font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;line-height:1.4;color:${C.royal};padding-bottom:4px">${escapeHtml(product.category)}</div>`
    : ""
}
<div class="ink" style="font-family:${FONT};font-size:14.5px;font-weight:700;line-height:1.4;color:${C.ink};letter-spacing:-0.01em">${escapeHtml(product.title)}</div>
${
  product.description
    ? `<div class="muted" style="padding-top:4px;font-family:${FONT};font-size:12px;line-height:1.55;color:${C.muted}">${escapeHtml(product.description)}</div>`
    : ""
}
${productChips(product.chips)}
${
  product.lineTotal
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px"><tr>
<td class="faint" style="font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${C.faint}">Line total</td>
<td align="right" class="ink" style="font-family:${FONT};font-size:15px;font-weight:700;color:${C.ink};white-space:nowrap">${escapeHtml(product.lineTotal)}</td>
</tr></table>`
    : ""
}
</td>
</tr></table>`
}

function summaryBlock(summary: EmailSummary): string {
  const lines = summary.lines
    .map(
      (line) =>
        `<tr>
<td class="body" style="padding:7px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.body}">${escapeHtml(line.label)}</td>
<td align="right" class="${line.discount ? "discount" : "ink"}" style="padding:7px 0;font-family:${FONT};font-size:13px;line-height:1.5;font-weight:600;color:${line.discount ? "#0a6b45" : C.ink};white-space:nowrap">${escapeHtml(line.value)}</td>
</tr>`
    )
    .join("")

  const total = summary.total
    ? `<tr><td colspan="2" style="padding:6px 0 0"><div class="rule" style="height:1px;line-height:1px;font-size:0;background-color:${C.line}">&nbsp;</div></td></tr>
<tr>
<td class="ink" style="padding:13px 0 0;font-family:${FONT};font-size:14px;font-weight:700;line-height:1.4;color:${C.ink}">${escapeHtml(summary.total.label)}${
        summary.total.note
          ? `<div class="muted" style="padding-top:3px;font-size:11.5px;font-weight:400;color:${C.muted}">${escapeHtml(summary.total.note)}</div>`
          : ""
      }</td>
<td align="right" class="ink" style="padding:13px 0 0;font-family:${FONT};font-size:21px;font-weight:700;letter-spacing:-0.02em;color:${C.ink};white-space:nowrap">${escapeHtml(summary.total.value)}</td>
</tr>`
    : ""

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.surface}" class="surface" style="margin:6px 0 2px;border:1px solid ${C.line};border-radius:14px;background-color:${C.surface}">
<tr><td style="padding:16px 18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${lines}${total}</table>
</td></tr></table>`
}

function button(label: string, url: string, primary: boolean): string {
  const style = primary
    ? `${gradient(C.royal, C.royalDeep, C.royalDeep)}color:${C.white};border:1px solid ${C.royalDeep}`
    : `background-color:${C.white};color:${C.inkSoft};border:1px solid ${C.line}`
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" style="display:inline-block;margin:0 8px 8px 0"><tr>
<td align="center" style="border-radius:10px;${style}">
<a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:13.5px;font-weight:700;line-height:1.2;letter-spacing:0.01em;text-decoration:none;color:${primary ? C.white : C.inkSoft};border-radius:10px">${escapeHtml(label)}</a>
</td></tr></table>`
}

function noticeBar(options: {
  background: string
  border: string
  color: string
  title?: string
  text: string
  className: string
}): string {
  return `<tr><td class="${options.className} notice-pad" style="padding:13px 24px;background-color:${options.background};border-bottom:1px solid ${options.border}">
<p style="margin:0;font-family:${FONT};font-size:12.5px;line-height:1.55;color:${options.color}">
${options.title ? `<strong style="font-weight:700">${escapeHtml(options.title)}</strong> ` : ""}${escapeHtml(options.text)}</p>
</td></tr>`
}

export function renderEmail(input: RenderInput): RenderedEmail {
  const blocks = paragraphs(input.body)
  const tone: EmailTone = input.demoNotice ? "demo" : input.tone ?? "brand"
  const company = input.company
  const siteLabel = company.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")

  const demoBanner = input.demoNotice
    ? noticeBar({
        background: "#fff7e6",
        border: "#f0d9a8",
        color: "#7a5200",
        title: "Demo message.",
        text: input.demoNotice,
        className: "notice-demo",
      })
    : ""

  const redirected = input.redirectedFrom
    ? noticeBar({
        background: "#eef4ff",
        border: C.line,
        color: "#2b4b96",
        text: `Originally addressed to ${input.redirectedFrom} — redirected to this test inbox.`,
        className: "notice-redirect",
      })
    : ""

  const badges = input.badges?.length
    ? `<div style="padding:0 0 12px;font-size:0;line-height:0">${input.badges.map(badgePill).join("")}</div>`
    : ""

  const eyebrow = input.eyebrow
    ? `<div class="accent" style="font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${C.royal};padding-bottom:8px">${escapeHtml(input.eyebrow)}</div>`
    : ""

  const products = input.products?.length
    ? `<div style="padding-top:8px">
<div style="font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:${C.faint};padding:4px 0 10px">${input.products.length === 1 ? "System" : "Systems"}</div>
${input.products.map(productCard).join("")}</div>`
    : ""

  const summary = input.summary ? summaryBlock(input.summary) : ""
  const meta = input.meta?.length ? metaGrid(input.meta) : ""

  const actions =
    input.ctaLabel && input.ctaUrl
      ? `<div style="padding:20px 0 2px">${button(input.ctaLabel, input.ctaUrl, true)}${
          input.secondaryCta ? button(input.secondaryCta.label, input.secondaryCta.url, false) : ""
        }</div>`
      : ""

  /**
   * The header sits on white, and that is not a style choice.
   *
   * The brand mark is a multi-colour logo on a transparent background whose
   * ink is deep navy. On a navy header it is very nearly invisible — the two
   * are the same darkness — and recolouring somebody's logo to knock it out in
   * white is not a decision code gets to make. So the mark keeps its own
   * colours on the surface it was drawn for, and the brand's navy and royal
   * blue carry through the accent rule, the status token and the buttons
   * instead.
   *
   * `bgcolor` is set as well as the inline style, because some clients honour
   * the attribute when they ignore the CSS. Belt and braces: the mark's own
   * white plate is baked into the PNG, so even a client that inverts this cell
   * cannot take the light surface out from under the wordmark — an inverter
   * repaints backgrounds, never image pixels.
   */
  const brand = `<tr><td bgcolor="${C.card}" class="card brand-pad" style="padding:22px 24px 0;background-color:${C.card}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle">
${
  input.logoSrc
    ? `<img src="${escapeHtml(input.logoSrc)}" width="188" height="72" alt="${escapeHtml(company.name)}" style="display:block;width:188px;height:72px;border:0" border="0">`
    : `<div style="font-family:${FONT};font-size:17px;font-weight:700;letter-spacing:-0.01em;color:${C.ink}">${escapeHtml(company.name)}</div>`
}
</td>
${
  company.descriptor
    ? `<td valign="middle" align="right" class="descriptor" style="font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;line-height:1.5;color:${C.muted};padding-left:16px">${escapeHtml(company.descriptor)}</td>`
    : ""
}
</tr></table>
<div style="height:3px;line-height:3px;font-size:0;margin-top:18px;border-radius:999px;${gradient(C.royal, C.cyan, C.royal)}">&nbsp;</div>
</td></tr>`

  const footerLines = [
    company.address,
    [company.phone, company.businessHours].filter(Boolean).join(" · "),
  ].filter((line): line is string => Boolean(line && line.trim()))

  const footer = `<tr><td bgcolor="${C.surface}" class="surface foot-pad" style="padding:22px 24px 26px;background-color:${C.surface};border-top:1px solid ${C.line}">
<div class="ink" style="font-family:${FONT};font-size:13px;font-weight:700;color:${C.ink};padding-bottom:6px">${escapeHtml(company.name)}</div>
${footerLines
  .map(
    (line) =>
      `<div class="muted" style="font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted}">${escapeHtml(line)}</div>`
  )
  .join("")}
<div style="height:14px;line-height:14px;font-size:0">&nbsp;</div>
<div class="muted" style="font-family:${FONT};font-size:12px;line-height:1.7;color:${C.muted}">
<a href="${escapeHtml(company.siteUrl)}" style="color:#2b4b96;text-decoration:none;font-weight:600">${escapeHtml(siteLabel)}</a>
&nbsp;&middot;&nbsp;
<a href="mailto:${escapeHtml(company.supportEmail)}" style="color:#2b4b96;text-decoration:none;font-weight:600">${escapeHtml(company.supportEmail)}</a>
</div>
<div style="height:12px;line-height:12px;font-size:0">&nbsp;</div>
<div class="faint" style="font-family:${FONT};font-size:11.5px;line-height:1.6;color:${C.faint}">
This message was sent to you because you contacted ${escapeHtml(company.name)} or placed a request with us. Reply to this e-mail and a person will read it.
</div>
</td></tr>`

  const html = `<!doctype html>
<html lang="en" style="background-color:${C.page}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="x-ua-compatible" content="ie=edge">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(input.subject)}</title>
<style>
  /* Only progressive enhancement lives here: a client that drops this block
     still gets the complete desktop layout from the inline styles. */

  /* Light is the default and the fallback.
     Every inline style carries a light value, so a client that does not
     support prefers-color-scheme, or is set to light, renders light
     without consulting anything here. The dark block below is an override,
     never the starting point. */
  :root { color-scheme: light dark; supported-color-schemes: light dark; }

  a { color:#2b4b96; }

  /* ── Small screens ──────────────────────────────────────────────────── */
  @media only screen and (max-width:620px) {
    .shell { padding:14px 8px !important; }
    .pad { padding:22px 18px 20px !important; }
    .brand-pad { padding:18px 18px 0 !important; }
    .foot-pad { padding:20px 18px 22px !important; }
    .descriptor { display:none !important; }
    /* Once the facts are one per row, the cap that made them sit two up only
       leaves a ragged gutter down the right. */
    .fact { max-width:none !important; margin-right:0 !important; }
    .h1 { font-size:21px !important; line-height:1.3 !important; }
    .btn a { display:block !important; text-align:center !important; }
  }

  /* ── Dark, when the reader's device asks for it ─────────────────────── */
  /* Honoured by Apple Mail, iOS Mail and Outlook.com. Gmail's apps ignore
     it and apply their own inversion instead, which is why every surface
     also carries an explicit colour and the brand mark has its light plate
     baked into the image. */
  @media (prefers-color-scheme: dark) {
    .page-bg, body { background-color:${D.page} !important; }
    .card { background-color:${D.card} !important; border-color:${D.line} !important; }
    .surface, .chip { background-color:${D.surface} !important; border-color:${D.line} !important; }
    .ink, .h1, .ink strong { color:${D.ink} !important; }
    .body, .body p { color:${D.body} !important; }
    .muted { color:${D.muted} !important; }
    .faint { color:${D.faint} !important; }
    .accent { color:${D.accent} !important; }
    .rule { background-color:${D.line} !important; }
    .chip { color:${D.body} !important; }
    .discount { color:#5fd3a0 !important; }
    a { color:${D.link} !important; }
    /* The notice bars keep their meaning, at a weight that works on dark. */
    .notice-demo { background-color:#2e2410 !important; border-color:#5c4a1c !important; }
    .notice-demo p { color:#f3d9a0 !important; }
    .notice-redirect { background-color:#152544 !important; border-color:#2a3f6b !important; }
    .notice-redirect p { color:#a8c4f5 !important; }
  }
</style>
</head>
<body class="page" style="margin:0;padding:0;width:100%;background-color:${C.page};-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" class="page-bg" style="background-color:${C.page}">
<tr><td class="shell" align="center" style="padding:28px 14px">

<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" class="card" style="width:100%;max-width:600px;background-color:${C.card};border:1px solid ${C.line};border-radius:18px;overflow:hidden">
${brand}${demoBanner}${redirected}
<tr><td class="pad card" bgcolor="${C.card}" style="padding:26px 24px 24px;background-color:${C.card}">
${statusToken(tone)}${eyebrow}
<h1 class="h1 ink" style="margin:0 0 ${badges ? "14px" : "12px"};font-family:${FONT};font-size:24px;line-height:1.28;font-weight:700;letter-spacing:-0.025em;color:${C.ink}">${escapeHtml(input.heading)}</h1>
${badges}
${blocks
  .map(
    (block) =>
      `<p class="body" style="margin:0 0 13px;font-family:${FONT};font-size:14.5px;line-height:1.68;color:${C.body}">${escapeHtml(block).replace(/\n/g, "<br>")}</p>`
  )
  .join("")}
${meta}${products}${summary}${actions}
</td></tr>
${footer}
</table>

</td></tr></table>
</body></html>`

  const text = toPlainText(input, blocks, siteLabel)
  return { subject: input.subject, html, text }
}

/**
 * The plain-text alternative.
 *
 * It carries the same facts as the HTML — products, configuration, every
 * pricing line — because some people read mail as text by choice and a
 * stripped-down "view this in a browser" note would be useless to them.
 */
function toPlainText(input: RenderInput, blocks: string[], siteLabel: string): string {
  const out: string[] = []
  if (input.demoNotice) out.push(`[DEMO] ${input.demoNotice}`, "")
  if (input.redirectedFrom) out.push(`Originally addressed to ${input.redirectedFrom} — redirected to this test inbox.`, "")
  if (input.eyebrow) out.push(input.eyebrow.toUpperCase())
  out.push(input.heading)
  if (input.badges?.length) out.push(input.badges.map((badge) => `[${badge.label.toUpperCase()}]`).join(" "))
  out.push("", ...blocks)

  if (input.meta?.length) {
    out.push("")
    for (const item of input.meta) out.push(`${item.label}: ${item.value}`)
  }

  if (input.products?.length) {
    out.push("", input.products.length === 1 ? "SYSTEM" : "SYSTEMS", "")
    for (const product of input.products) {
      out.push(`- ${product.title}${product.lineTotal ? ` — ${product.lineTotal}` : ""}`)
      if (product.category) out.push(`    ${product.category}`)
      for (const chip of product.chips) out.push(`    ${chip.label}: ${chip.value}`)
    }
  }

  if (input.summary) {
    out.push("")
    for (const line of input.summary.lines) out.push(`${line.label}: ${line.value}`)
    if (input.summary.total) {
      out.push(`${input.summary.total.label}: ${input.summary.total.value}`)
      if (input.summary.total.note) out.push(`(${input.summary.total.note})`)
    }
  }

  if (input.ctaLabel && input.ctaUrl) out.push("", `${input.ctaLabel}: ${input.ctaUrl}`)
  if (input.secondaryCta) out.push(`${input.secondaryCta.label}: ${input.secondaryCta.url}`)

  const company = input.company
  out.push("", "—", company.name)
  if (company.address) out.push(company.address)
  const contact = [company.phone, company.businessHours].filter(Boolean).join(" · ")
  if (contact) out.push(contact)
  out.push(`${siteLabel} · ${company.supportEmail}`)

  return out
    .filter((line, index, all) => !(line === "" && all[index - 1] === ""))
    .join("\n")
    .trim()
}
