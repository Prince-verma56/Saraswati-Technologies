import { POLICIES } from "@/components/policies/policy-data"
import { definePage, defineSection } from "../define"
import { field } from "../fields"

export const aboutPage = definePage({
  key: "about",
  title: "About",
  route: "/about",
  group: "Main pages",
  description: "Company introduction and key facts. Story, expertise, timeline, approach, platforms, facility and the closing CTA are layout sections.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "hero",
      label: "Introduction",
      description: "Page heading, introduction and key facts.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 50, required: true }),
        heading: field.text("Heading", { max: 100, required: true }),
        description: field.textarea("Description", { max: 360, rows: 3, required: true }),
        facts: field.list(
          "Key facts",
          "Fact",
          {
            label: field.text("Label", { max: 30, required: true }),
            value: field.text("Value", { max: 20, required: true }),
            note: field.text("Note", { max: 40 }),
            highlight: field.toggle("Highlight value"),
          },
          { maxItems: 4, help: "Only publish facts the company has verified." }
        ),
      },
      defaults: {
        eyebrow: "About Saraswati Technologies",
        heading: "Dedicated SAP Infrastructure Engineers Since 2015",
        description:
          "Headquartered in Sri Ganganagar, Rajasthan, Saraswati Technologies delivers enterprise SAP hosting, remote server access, and round-the-clock technical Basis administration for organizations across India and worldwide.",
        facts: [
          { label: "Founded", value: "2015", note: "10+ Years in SAP", highlight: false },
          { label: "SAP Relationship", value: "Partner", note: "PE Service Partner 2021", highlight: true },
          { label: "Operations", value: "24x7x365", note: "NOC Facility in Rajasthan", highlight: false },
          { label: "Environments", value: "500+", note: "Hosted Deployments", highlight: false },
        ],
      },
    }),
    defineSection({ key: "story", label: "Company story", description: "Layout section; its copy is maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "expertise", label: "Our expertise", description: "Layout section; image-led capability grid, maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "timeline", label: "Timeline", description: "Layout section; its copy is maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "approach", label: "Our approach", description: "Layout section; the five engagement steps, maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "trust", label: "Platforms & proof", description: "Layout section; technology platforms and published client statements.", fields: {}, defaults: {} }),
    defineSection({ key: "facility", label: "Facility", description: "Layout section; its copy is maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "cta", label: "Closing call to action", description: "Layout section; consultation banner, maintained in code.", fields: {}, defaults: {} }),
  ],
})

export const servicesPage = definePage({
  key: "services",
  title: "Services",
  route: "/services",
  group: "Main pages",
  description: "Services masthead. Service chapters come from the Services module.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "hero",
      label: "Masthead",
      description: "Page heading and primary call to action.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 50, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 320, rows: 3, required: true }),
        ctaLabel: field.text("Button label", { max: 40, required: true }),
        ctaHref: field.link("Button destination", { required: true }),
      },
      defaults: {
        eyebrow: "Technical Basis services",
        heading: "SAP managed services and 24×7 Basis administration",
        description:
          "Monitoring, Basis administration, kernel and support-package maintenance, HANA administration, migrations and backups for the SAP systems we host — handled by one technical team.",
        ctaLabel: "Request a consultation",
        ctaHref: "/contact",
      },
    }),
    defineSection({ key: "chapters", label: "Service chapters", description: "Rendered from published entries in the Services module.", locked: true, fields: {}, defaults: {} }),
    defineSection({ key: "scope", label: "Scope callout", description: "Layout section; its copy is maintained in code.", fields: {}, defaults: {} }),
    defineSection({ key: "feedback", label: "Page feedback", description: "Helpfulness rating prompt.", fields: {}, defaults: {} }),
    defineSection({
      key: "cta",
      label: "Closing call to action",
      description: "Consultation banner.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        title: field.text("Title", { max: 80, required: true }),
        description: field.textarea("Description", { max: 220, rows: 2, required: true }),
        ctaLabel: field.text("Button label", { max: 32, required: true }),
      },
      defaults: {
        eyebrow: "Technical consultation",
        title: "Need expert SAP infrastructure support?",
        description: "Discuss performance issues, patch schedules or a migration roadmap with our Basis team.",
        ctaLabel: "Schedule a consultation",
      },
    }),
  ],
})

export const contactPage = definePage({
  key: "contact",
  title: "Contact",
  route: "/contact",
  group: "Main pages",
  description: "Contact introduction and escalation note. Phone, e-mail and address come from Company Settings.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "intro",
      label: "Introduction",
      description: "Heading beside the enquiry form.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 80, required: true }),
        description: field.textarea("Description", { max: 280, rows: 3, required: true }),
      },
      defaults: {
        eyebrow: "Official Channels",
        heading: "Connect With Our Technical Desk",
        description:
          "Whether you need a custom SAP server quotation, landscape migration scoping, or emergency Basis support, our engineers are ready to assist.",
      },
    }),
    defineSection({
      key: "escalation",
      label: "Urgent escalation note",
      description: "Amber notice below the contact channels.",
      fields: {
        title: field.text("Title", { max: 60, required: true }),
        text: field.textarea("Text", { max: 260, rows: 2, required: true }),
      },
      defaults: {
        title: "Urgent Production Outage?",
        text: "If your live SAP system is halted by an unhandled dump or lock deadlock, call our primary phone directly for immediate P1 technical intervention.",
      },
    }),
  ],
})

export const caseStudiesPage = definePage({
  key: "case-studies",
  title: "Case Studies",
  route: "/case-studies",
  group: "Listings",
  description: "Listing introduction. The page is only reachable once a case study is published.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "intro",
      label: "Introduction",
      description: "Heading above the published case studies.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 280, rows: 2 }),
      },
      defaults: { eyebrow: "Case studies", heading: "SAP environments we have delivered", description: "" },
    }),
  ],
})

export const careersPage = definePage({
  key: "careers",
  title: "Careers",
  route: "/careers",
  group: "Listings",
  description: "Careers introduction. Reachable when the Careers module is enabled.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "intro",
      label: "Introduction",
      description: "Heading above open positions.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 280, rows: 2 }),
        emptyMessage: field.text("Message when no positions are open", { max: 160, required: true }),
      },
      defaults: {
        eyebrow: "Careers",
        heading: "Careers at Saraswati Technologies",
        description: "",
        emptyMessage: "There are no open positions right now.",
      },
    }),
  ],
})

export const industriesPage = definePage({
  key: "industries",
  title: "Industries",
  route: "/industries",
  group: "Main pages",
  description: "Industries served. No verified content exists yet, so this page stays offline until published.",
  kind: "structured",
  liveWithoutPublish: false,
  sections: [
    defineSection({
      key: "intro",
      label: "Introduction",
      description: "Page heading.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 320, rows: 3, required: true }),
      },
      defaults: { eyebrow: "Industries", heading: "", description: "" },
    }),
    defineSection({
      key: "industries",
      label: "Industries",
      description: "Each industry with a short, verified description.",
      fields: {
        items: field.list(
          "Industries",
          "Industry",
          { name: field.text("Name", { max: 60, required: true }), description: field.textarea("Description", { max: 300, rows: 2, required: true }) },
          { required: true, minItems: 1, maxItems: 12 }
        ),
      },
      defaults: { items: [] },
    }),
  ],
})

const policySection = (slug: keyof typeof POLICIES & string) => {
  const policy = POLICIES[slug]
  return [
    defineSection({
      key: "header",
      label: "Header",
      description: "Title, summary and effective date.",
      locked: true,
      fields: {
        title: field.text("Title", { max: 80, required: true }),
        subtitle: field.textarea("Summary", { max: 240, rows: 2, required: true }),
        effectiveDate: field.text("Effective date", { max: 40, required: true }),
      },
      defaults: { title: policy.title, subtitle: policy.subtitle, effectiveDate: policy.effectiveDate },
    }),
    defineSection({
      key: "body",
      label: "Policy text",
      description: "Numbered clauses. Separate paragraphs with a blank line. Legal review required before publishing.",
      locked: true,
      fields: {
        clauses: field.list(
          "Clauses",
          "Clause",
          { heading: field.text("Heading", { max: 120, required: true }), text: field.textarea("Text", { max: 4000, rows: 6, required: true }) },
          { required: true, minItems: 1, maxItems: 30 }
        ),
      },
      defaults: {
        clauses: policy.sections.map((section) => ({ heading: section.heading, text: section.paragraphs.join("\n\n") })),
      },
    }),
  ] as const
}

export const POLICY_SLUGS = ["privacy-policy", "terms-and-conditions", "disclaimer", "delivery-policy", "refund-policy"] as const
export type PolicySlug = (typeof POLICY_SLUGS)[number]

export const policyPages = POLICY_SLUGS.map((slug) =>
  definePage({
    key: `policy-${slug}`,
    title: POLICIES[slug].title,
    route: `/policies/${slug}`,
    group: "Legal",
    description: "Legal text. Changes need owner and legal review.",
    kind: "policy",
    liveWithoutPublish: true,
    sections: policySection(slug),
  })
)

export type PolicyPageDefinition = (typeof policyPages)[number]
