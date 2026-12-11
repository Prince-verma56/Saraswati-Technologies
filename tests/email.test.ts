import assert from "node:assert/strict"
import { after, describe, it } from "node:test"
import { eq, like } from "drizzle-orm"
import { blockedReason, DELIBERATELY_ABSENT, EMAIL_TEMPLATES, templateDefinition } from "@/lib/email/catalogue"
import { escapeHtml, placeholdersUsed, renderEmail, substitute } from "@/lib/server/email/render"
import { amountInWords, demoInvoiceSnapshot, demoPlaceholders } from "@/lib/server/email/samples"
import { renderInvoicePdf } from "@/lib/server/invoice/pdf"
import { applyDemoOverride } from "@/lib/server/mail"
import { emailImageUrl, resolveEmailImages } from "@/lib/server/email/brand"
import { getDb } from "@/lib/server/db/client"
import { emailLog } from "@/lib/server/db/schema"

const SELLER = { name: "Test Seller", addressLines: ["Line one"], gstin: "08BPSPK5020C1Z1" }
const COMPANY = {
  name: "Saraswati Technologies",
  descriptor: "SAP hosting and managed Basis support",
  address: "Jaipur, Rajasthan",
  phone: "+91 00000 00000",
  supportEmail: "support@example.com",
  businessHours: "Mon-Sat, 9:30-18:30",
  siteUrl: "https://example.com",
}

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

  it("attaches the invoice only where a payment has actually completed", () => {
    const attaching = EMAIL_TEMPLATES.filter((template) => template.attachesInvoice).map((t) => t.key)
    // A document goes out when the money question is settled, and only then.
    // The confirmation carries the invoice so a paid order sends one message
    // rather than two about the same event; `invoice_issued` covers a document
    // raised later; `order_zero_value` carries a summary for an order where
    // nothing was ever due. An unpaid, pending or failed order has nothing to
    // send, and must not appear here.
    assert.deepEqual(attaching.sort(), ["invoice_issued", "order_zero_value", "payment_successful"])
  })

  it("never attaches a document to an unpaid, failed or cancelled order", () => {
    for (const template of EMAIL_TEMPLATES) {
      if (!template.attachesInvoice) continue
      assert.ok(
        !/pending|failed|cancelled|created/.test(template.key),
        `${template.key} must not carry an invoice: nothing has been paid`
      )
    }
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
      company: COMPANY,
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
      company: COMPANY,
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

describe("the demo recipient override", () => {
  const CUSTOMER = "a.real.customer@some-other-domain.example"
  const INBOX = "support@saraswatitechnologies.in"
  const ON = { demo: true, inbox: INBOX }
  const OFF = { demo: false, inbox: INBOX }

  it("leaves a message untouched when demo mode is off", () => {
    const { message, headers } = applyDemoOverride({ to: CUSTOMER, subject: "Your order", text: "Thank you." }, OFF)
    assert.equal(message.to, CUSTOMER)
    assert.equal(message.subject, "Your order")
    assert.equal(headers, undefined)
  })

  it("redirects a customer message to the demo inbox", () => {
    const { message } = applyDemoOverride({ to: CUSTOMER, subject: "Your order", text: "Thank you." }, ON)
    assert.equal(message.to, INBOX)
    assert.notEqual(message.to, CUSTOMER)
  })

  it("redirects a message that no template produced", () => {
    // The administrator invitation and password reset call sendMail directly.
    // They must meet the same gate, or they are a way around it.
    const { message } = applyDemoOverride({ to: CUSTOMER, subject: "Reset your password", text: "Use this link." }, ON)
    assert.equal(message.to, INBOX)
    assert.ok(message.text.startsWith("[DEMO]"), "an untemplated message must still be labelled")
    assert.ok(message.text.includes(CUSTOMER), "the body must say who it was meant for")
  })

  it("marks the subject once, however the message arrives", () => {
    const fresh = applyDemoOverride({ to: CUSTOMER, subject: "Your order", text: "x" }, ON)
    assert.equal(fresh.message.subject, "[DEMO] Your order")

    const marked = applyDemoOverride({ to: CUSTOMER, subject: "[DEMO] Your order", text: "x", demoLabelled: true }, ON)
    assert.equal(marked.message.subject, "[DEMO] Your order")
  })

  it("does not label a templated message twice", () => {
    const { message } = applyDemoOverride(
      { to: CUSTOMER, subject: "[DEMO] Your order", text: "Thank you.", demoLabelled: true },
      ON
    )
    assert.equal(message.text, "Thank you.")
  })

  it("keeps the intended recipient as internal metadata only", () => {
    const { headers } = applyDemoOverride({ to: CUSTOMER, subject: "Your order", text: "x" }, ON)
    assert.equal(headers?.["X-Saraswati-Demo"], "true")
    assert.equal(headers?.["X-Saraswati-Intended-Recipient"], CUSTOMER)
  })

  it("redirects an attachment along with its message", () => {
    const { message } = applyDemoOverride(
      {
        to: CUSTOMER,
        subject: "Your invoice",
        text: "x",
        attachments: [{ filename: "invoice.pdf", content: Buffer.from("%PDF"), contentType: "application/pdf" }],
      },
      ON
    )
    assert.equal(message.to, INBOX)
    assert.equal(message.attachments?.length, 1)
  })

  it("refuses to deliver rather than fall through to the customer", () => {
    // With no demo inbox configured, delivering as addressed would contact the
    // real customer. An empty recipient makes sendMail fail instead.
    const { message } = applyDemoOverride({ to: CUSTOMER, subject: "Your order", text: "x" }, { demo: true, inbox: "" })
    assert.equal(message.to, "")
  })
})

describe("the design system", () => {
  const BASE = {
    subject: "Payment received",
    preheader: "Your payment is confirmed.",
    heading: "Payment Successfully Received",
    body: "Hello Demo Customer,\n\nWe have received your payment.",
    ctaLabel: "View your order",
    ctaUrl: "https://example.com/orders/token",
    company: COMPANY,
  }

  const PRODUCTS = [
    {
      title: "SAP S/4HANA 2025 with Fiori (FAA)",
      category: "Cloud · ERP Solutions",
      imageUrl: "https://example.com/images/s4hana.png",
      chips: [
        { label: "Access duration", value: "1 Month" },
        { label: "Users", value: "50 Users" },
        { label: "Instances", value: "1" },
      ],
      lineTotal: "₹1,77,000",
    },
    {
      title: "SAP ECC 6.0 EHP8 IDES",
      chips: [{ label: "Instances", value: "2" }],
      lineTotal: "₹7,080",
    },
  ]

  const SUMMARY = {
    lines: [
      { label: "Taxable value", value: "₹1,56,000" },
      { label: "GST @ 18%", value: "₹28,080" },
      { label: "Coupon SAVE10", value: "−₹2,000", discount: true },
    ],
    total: { label: "Total", value: "₹1,84,080", note: "Listed prices include GST at 18%." },
  }

  it("keeps the content column at the 600px e-mail width", () => {
    assert.match(renderEmail(BASE).html, /max-width:600px/)
  })

  it("builds the layout from tables, not flexbox or grid", () => {
    const html = renderEmail(BASE).html
    assert.ok(html.includes('role="presentation"'), "the layout tables must be marked presentational")
    assert.ok(!/display:\s*(flex|grid)/.test(html), "flexbox and grid do not render in Outlook")
  })

  it("carries no script and no remote stylesheet", () => {
    const html = renderEmail(BASE).html
    assert.ok(!/<script/i.test(html))
    assert.ok(!/<link\b/i.test(html))
    assert.ok(!/\son[a-z]+=/i.test(html), "no inline event handlers")
  })

  it("renders a card per system, with its configuration as separate values", () => {
    const html = renderEmail({ ...BASE, products: PRODUCTS }).html
    assert.ok(html.includes("SAP S/4HANA 2025 with Fiori (FAA)"))
    assert.ok(html.includes("SAP ECC 6.0 EHP8 IDES"))
    for (const label of ["Access duration", "Users", "Instances"]) {
      assert.ok(html.includes(label), `${label} must be shown as its own value`)
    }
    assert.ok(html.includes("1 Month") && html.includes("50 Users"))
  })

  it("falls back to a branded tile rather than a broken image", () => {
    const html = renderEmail({ ...BASE, products: PRODUCTS }).html
    // One product has an image, one has none: exactly one <img> for a product.
    const sources = [...html.matchAll(/<img[^>]+src="([^"]*)"/g)].map((match) => match[1])
    assert.ok(sources.includes("https://example.com/images/s4hana.png"))
    assert.ok(!sources.some((src) => src.trim() === ""), "an empty src is a broken image")
    // The second card shows its monogram instead.
    assert.ok(html.includes(">EC<") || html.includes(">E6<"), "the fallback tile must carry a monogram")
  })

  it("never links an image it cannot guarantee will load", () => {
    const html = renderEmail({
      ...BASE,
      products: [{ title: "SAP BTP", chips: [], lineTotal: "₹11,800" }],
    }).html
    assert.ok(!/<img[^>]+src="(?!cid:)[^"]*localhost/.test(html))
  })

  it("shows every pricing line and highlights the total", () => {
    const html = renderEmail({ ...BASE, summary: SUMMARY }).html
    for (const line of SUMMARY.lines) {
      assert.ok(html.includes(line.label), `${line.label} is missing`)
      assert.ok(html.includes(line.value), `${line.value} is missing`)
    }
    assert.ok(html.includes("₹1,84,080"))
    assert.ok(html.includes("Listed prices include GST at 18%."))
  })

  it("states a discount in its own colour", () => {
    const html = renderEmail({ ...BASE, summary: SUMMARY }).html
    assert.match(html, /color:#0a6b45[^"]*">−₹2,000/)
  })

  it("shows status badges and never invents one", () => {
    const html = renderEmail({
      ...BASE,
      tone: "success",
      badges: [
        { label: "Payment successful", tone: "success" as const },
        { label: "Order confirmed", tone: "success" as const },
      ],
    }).html
    assert.ok(html.includes("Payment successful"))
    assert.ok(html.includes("Order confirmed"))
  })

  it("puts verified company detail in the footer", () => {
    const html = renderEmail(BASE).html
    assert.ok(html.includes(COMPANY.address))
    assert.ok(html.includes(COMPANY.supportEmail))
    assert.ok(html.includes(COMPANY.businessHours))
  })

  it("gives a flat colour before every gradient, for Outlook", () => {
    const html = renderEmail(BASE).html
    for (const match of html.matchAll(/style="([^"]*linear-gradient[^"]*)"/g)) {
      assert.match(match[1], /background-color:#[0-9a-f]{6}/i)
    }
  })

  it("repeats the whole message in plain text", () => {
    const { text } = renderEmail({ ...BASE, products: PRODUCTS, summary: SUMMARY, meta: [{ label: "Order", value: "ST-DEMO-000042" }] })
    assert.ok(text.includes("SAP S/4HANA 2025 with Fiori (FAA)"))
    assert.ok(text.includes("Access duration: 1 Month"))
    assert.ok(text.includes("Users: 50 Users"))
    assert.ok(text.includes("Total: ₹1,84,080"))
    assert.ok(text.includes("Order: ST-DEMO-000042"))
    assert.ok(text.includes("https://example.com/orders/token"))
    assert.ok(!text.includes("<"), "the text alternative must not contain markup")
  })
})

describe("cart and browsing activity cannot be e-mailed", () => {
  const CART_KEYS = ["cart_item_added", "cart_item_removed", "cart_updated", "checkout_opened", "product_viewed"]

  it("refuses every blocked key, so no sender can resolve one", () => {
    for (const key of CART_KEYS) {
      assert.equal(templateDefinition(key), undefined, `${key} must not resolve to a template`)
      assert.ok(blockedReason(key), `${key} must record why it is refused`)
    }
  })

  it("keeps blocked keys out of the catalogue the admin panel lists", () => {
    const listed = new Set(EMAIL_TEMPLATES.map((template) => template.key))
    for (const key of CART_KEYS) assert.ok(!listed.has(key), `${key} must not be offered to an administrator`)
  })

  it("states a reason for every absence, so it reads as a decision", () => {
    for (const entry of DELIBERATELY_ABSENT) assert.ok(entry.reason.length > 30, `${entry.key} needs a real reason`)
  })
})

describe("every order message declares what it shows", () => {
  it("gives the order templates the placeholders their cards need", () => {
    for (const template of EMAIL_TEMPLATES.filter((item) => item.showsOrder)) {
      assert.ok(
        template.placeholders.includes("order_total") || template.placeholders.includes("order_number"),
        `${template.key} shows an order but declares no order placeholders`
      )
    }
  })

  it("only attaches the invoice where the copy says it is attached", () => {
    for (const template of EMAIL_TEMPLATES) {
      if (!template.attachesInvoice) continue
      assert.match(template.body + template.preheader, /attach/i, `${template.key} attaches a PDF without saying so`)
    }
  })
})

describe("product images always resolve to something that renders", () => {
  it("passes an absolute URL and a site path through, and refuses a guess", () => {
    assert.equal(emailImageUrl("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png")
    assert.equal(emailImageUrl("/images/generated/products/sap-ecc.png"), "/images/generated/products/sap-ecc.png")
    // A media-library UUID is not a path: guessing one becomes a broken image.
    assert.equal(emailImageUrl("0f9a2d64-1f2b-4a7e-9a1f-9f4a0c2b7a11"), undefined)
    assert.equal(emailImageUrl(""), undefined)
    assert.equal(emailImageUrl(null), undefined)
  })

  it("attaches a built thumbnail and references it by cid", async () => {
    const { items, attachments } = await resolveEmailImages([
      { imageUrl: "/images/generated/products/sap-ecc.png" },
    ])
    assert.equal(attachments.length, 1)
    assert.equal(attachments[0].contentType, "image/png")
    assert.ok(attachments[0].content.length > 0)
    assert.equal(items[0].imageUrl, `cid:${attachments[0].cid}`)
  })

  it("attaches one copy of an image used twice", async () => {
    const reference = "/images/generated/products/sap-btp.png"
    const { items, attachments } = await resolveEmailImages([{ imageUrl: reference }, { imageUrl: reference }])
    assert.equal(attachments.length, 1)
    assert.equal(items[0].imageUrl, items[1].imageUrl)
  })

  it("drops a reference it cannot resolve, so the card falls back to its tile", async () => {
    const { items, attachments } = await resolveEmailImages([{ imageUrl: "/images/does-not-exist.png" }])
    assert.equal(attachments.length, 0)
    assert.equal(items[0].imageUrl, undefined)
  })

  it("never reads outside the thumbnail folder", async () => {
    const { attachments } = await resolveEmailImages([
      { imageUrl: "/../../../../.env.local" },
      { imageUrl: "/images/../../package.json" },
    ])
    assert.equal(attachments.length, 0, "a traversal attempt must resolve to nothing")
  })

  it("leaves an already-resolved source alone", async () => {
    const { items, attachments } = await resolveEmailImages([
      { imageUrl: "cid:already-attached" },
      { imageUrl: "https://cdn.example.com/a.png" },
    ])
    assert.equal(attachments.length, 0)
    assert.equal(items[0].imageUrl, "cid:already-attached")
    assert.equal(items[1].imageUrl, "https://cdn.example.com/a.png")
  })
})
