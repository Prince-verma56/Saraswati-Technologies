import assert from "node:assert/strict"
import { after, describe, it } from "node:test"
import { eq, like } from "drizzle-orm"
import { DELIBERATELY_ABSENT, EMAIL_TEMPLATES, templateDefinition } from "@/lib/email/catalogue"
import { escapeHtml, placeholdersUsed, renderEmail, substitute } from "@/lib/server/email/render"
import { amountInWords, demoInvoiceSnapshot, demoPlaceholders } from "@/lib/server/email/samples"
import { renderInvoicePdf } from "@/lib/server/invoice/pdf"
import { getDb } from "@/lib/server/db/client"
import { emailLog } from "@/lib/server/db/schema"

const SELLER = { name: "Test Seller", addressLines: ["Line one"], gstin: "08BPSPK5020C1Z1" }

describe("the template catalogue", () => {
  it("has no duplicate keys", () => {
    const keys = EMAIL_TEMPLATES.map((template) => template.key)
    assert.equal(new Set(keys).size, keys.length)
  })

  it("gives every template a subject, a heading and a body", () => {
    for (const template of EMAIL_TEMPLATES) {
      assert.ok(template.subject.trim(), `${template.key} has no subject`)
      assert.ok(template.heading.trim(), `${template.key} has no heading`)
      assert.ok(template.body.trim(), `${template.key} has no body`)
    }
  })

  it("declares every placeholder its copy actually uses", () => {
    // `action_url` and `order_token` are supplied by the sender, not the data.
    const supplied = new Set(["action_url", "order_token"])
    for (const template of EMAIL_TEMPLATES) {
      const declared = new Set([...template.placeholders, ...supplied])
      const used = [
        ...placeholdersUsed(template.subject),
        ...placeholdersUsed(template.body),
        ...placeholdersUsed(template.heading),
        ...placeholdersUsed(template.ctaPath),
      ]
      for (const name of used) {
        assert.ok(declared.has(name), `${template.key} uses {{${name}}} without declaring it`)
      }
    }
  })

  it("records the notifications it deliberately does not send", () => {
    const absent = DELIBERATELY_ABSENT.map((entry) => entry.key)
    assert.ok(absent.includes("cart_item_added"))
    for (const entry of DELIBERATELY_ABSENT) assert.ok(entry.reason.length > 20)
  })

  it("only attaches the invoice to the invoice message", () => {
    const attaching = EMAIL_TEMPLATES.filter((template) => template.attachesInvoice).map((t) => t.key)
    assert.deepEqual(attaching, ["invoice_issued"])
  })
})

describe("rendering is substitution, never evaluation", () => {
  it("escapes a value so a template cannot be made to inject markup", () => {
    const html = substitute("Hello {{name}}", { name: "<script>alert(1)</script>" }, true)
    assert.ok(!html.includes("<script>"))
    assert.ok(html.includes("&lt;script&gt;"))
  })

  it("escapes the dangerous characters", () => {
    assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;")
  })

  it("leaves an unknown placeholder visible rather than blanking it", () => {
    // A missing figure in an invoice e-mail must be obvious, not invisible.
    assert.equal(substitute("Total {{order_total}}", {}, true), "Total {{order_total}}")
  })

  it("produces a plain-text alternative alongside the HTML", () => {
    const rendered = renderEmail({
      subject: "Subject",
      preheader: "Preheader",
      heading: "Heading",
      body: "First paragraph.\n\nSecond paragraph.",
      ctaLabel: "Open",
      ctaUrl: "https://example.com/x",
      companyName: "Saraswati Technologies",
      siteUrl: "https://example.com",
      supportEmail: "support@example.com",
    })
    assert.ok(rendered.html.includes("<!doctype html>"))
    assert.ok(rendered.text.includes("First paragraph."))
    assert.ok(rendered.text.includes("Second paragraph."))
    assert.ok(rendered.text.includes("https://example.com/x"))
    assert.ok(!rendered.text.includes("<p"), "the text alternative must not contain markup")
  })

  it("marks a redirected message with who it was really for", () => {
    const rendered = renderEmail({
      subject: "s",
      preheader: "p",
      heading: "h",
      body: "b",
      ctaLabel: "",
      ctaUrl: "",
      demoNotice: "Simulated transaction.",
      redirectedFrom: "real.customer@example.com",
      companyName: "C",
      siteUrl: "https://example.com",
      supportEmail: "s@example.com",
    })
    assert.ok(rendered.html.includes("real.customer@example.com"))
    assert.ok(rendered.html.includes("Demo message."))
    assert.ok(rendered.text.startsWith("[DEMO]"))
  })
})

describe("the delivery log prevents duplicates", () => {
  const key = `test-dedupe-${Date.now()}`

  after(async () => {
    await getDb().delete(emailLog).where(like(emailLog.dedupeKey, "test-dedupe-%"))
  })

  it("refuses a second row for the same thing", async () => {
    const db = getDb()
    const row = {
      templateKey: "payment_successful",
      toEmail: "someone@example.com",
      subject: "Payment received",
      dedupeKey: key,
    }
    const [first] = await db.insert(emailLog).values(row).onConflictDoNothing({ target: emailLog.dedupeKey }).returning({ id: emailLog.id })
    assert.ok(first, "the first send should be claimed")

    // A retried webhook arrives: the same thing must not be e-mailed twice.
    const second = await db.insert(emailLog).values(row).onConflictDoNothing({ target: emailLog.dedupeKey }).returning({ id: emailLog.id })
    assert.equal(second.length, 0, "a duplicate must be refused by the database, not merely by a check")

    const rows = await db.select().from(emailLog).where(eq(emailLog.dedupeKey, key))
    assert.equal(rows.length, 1)
  })
})

describe("the demo invoice document", () => {
  it("renders a PDF", async () => {
    const bytes = await renderInvoicePdf(demoInvoiceSnapshot(SELLER))
    assert.ok(bytes.byteLength > 1000, "a PDF of a few bytes is not a document")
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-")
  })

  it("is declared a demo, never a tax invoice", () => {
    const snapshot = demoInvoiceSnapshot(SELLER)
    assert.equal(snapshot.kind, "demo")
    assert.ok(snapshot.notes.some((note) => note.toLowerCase().includes("not a tax invoice")))
    assert.ok(/simulated/i.test(snapshot.paymentStatus))
  })

  it("omits bank details from a demo document", () => {
    const snapshot = demoInvoiceSnapshot(SELLER)
    const text = JSON.stringify(snapshot).toLowerCase()
    assert.ok(!text.includes("ifsc"), "a demo document must not carry bank details")
    assert.ok(!text.includes("account no"))
  })

  it("keeps duration and user count as separate values", () => {
    for (const line of demoInvoiceSnapshot(SELLER).lines) {
      assert.ok(line.durationLabel, "each line states its own access duration")
      assert.ok(line.userLabel, "each line states its own user count")
      assert.ok(!line.description.includes("·"), "the description must not fuse the two axes")
    }
  })

  it("adds up: taxable value plus tax equals the total", () => {
    const snapshot = demoInvoiceSnapshot(SELLER)
    const tax = snapshot.taxLines.reduce((sum, line) => sum + line.amount, 0)
    assert.equal(snapshot.taxableValue + tax, snapshot.total)
    assert.equal(snapshot.lines.reduce((sum, line) => sum + line.lineTotal, 0), snapshot.subtotal)
  })

  it("writes the amount in Indian numbering", () => {
    assert.equal(amountInWords(184_080), "One Lakh Eighty Four Thousand Eighty Rupees")
    assert.equal(amountInWords(5_900), "Five Thousand Nine Hundred Rupees")
    assert.equal(amountInWords(0), "Zero Rupees")
  })
})

describe("sample data is obviously a rehearsal", () => {
  it("never uses a real-looking customer or address", () => {
    const values = demoPlaceholders()
    assert.match(values.customer_email, /@example\.com$/)
    assert.match(values.order_number, /DEMO/)
    assert.match(values.invoice_number, /^DEMO\//)
  })

  it("covers every placeholder the templates declare", () => {
    const values = demoPlaceholders()
    const supplied = new Set([...Object.keys(values), "company_name", "site_url", "year"])
    for (const template of EMAIL_TEMPLATES) {
      for (const name of template.placeholders) {
        assert.ok(supplied.has(name), `the demo data has no value for {{${name}}} used by ${template.key}`)
      }
    }
  })

  it("resolves every template key it claims to cover", () => {
    for (const template of EMAIL_TEMPLATES) {
      assert.ok(templateDefinition(template.key), `${template.key} is not resolvable`)
    }
    assert.equal(templateDefinition("not_a_template"), undefined)
  })
})
