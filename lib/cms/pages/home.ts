import { COMPANY_METRICS } from "@/data/mock/homepage-data"
import { definePage, defineSection } from "../define"
import { field } from "../fields"

/**
 * Homepage sections. Defaults are the verified copy shipped in the handcrafted
 * components, so the page looks identical until an administrator publishes a
 * change. Product cards, testimonials and the catalogue stay data-driven from
 * their verified sources; only the surrounding copy is managed here.
 */
export const homePage = definePage({
  key: "home",
  title: "Home",
  route: "/",
  group: "Main pages",
  description: "Hero, featured products, product explorer, services, about, testimonials and closing CTA.",
  kind: "structured",
  liveWithoutPublish: true,
  sections: [
    defineSection({
      key: "hero",
      label: "Hero",
      description: "First-frame headline beside the architectural render. Always visible.",
      locked: true,
      fields: {
        badge: field.text("Badge", { max: 40, required: true, help: "Shown above the headline. Keep partner wording verified." }),
        headline: field.list(
          "Headline lines",
          "Line",
          {
            text: field.text("Line text", { max: 32, required: true }),
            accent: field.toggle("Gradient accent"),
          },
          { required: true, minItems: 1, maxItems: 5, help: "Each line breaks deliberately in the narrow copy column." }
        ),
        description: field.textarea("Description", { max: 220, rows: 3, required: true }),
        primaryCtaLabel: field.text("Primary button label", { max: 32, required: true }),
        primaryCtaHref: field.link("Primary button destination", { required: true }),
        secondaryCtaLabel: field.text("Secondary button label", { max: 32, required: true }),
        secondaryCtaHref: field.link("Secondary button destination", { required: true }),
      },
      defaults: {
        badge: "SAP Silver Partner",
        headline: [
          { text: "Run Your", accent: false },
          { text: "SAP Business", accent: false },
          { text: "Smarter, Faster,", accent: true },
          { text: "Anywhere.", accent: false },
        ],
        description: "Enterprise-grade SAP hosting, managed services and remote access — built for performance, security and scale.",
        primaryCtaLabel: "Explore Solutions",
        primaryCtaHref: "/solutions",
        secondaryCtaLabel: "Watch Overview",
        secondaryCtaHref: "/about",
      },
    }),
    defineSection({
      key: "featured",
      label: "Featured products",
      description: "Intro beside the four featured product cards in the first frame. Always visible.",
      locked: true,
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        headingLead: field.text("Heading (first words)", { max: 40, required: true }),
        headingTail: field.text("Heading (kept on one line)", { max: 30, help: "Never wraps, e.g. a product name." }),
        description: field.textarea("Description", { max: 200, rows: 2, required: true }),
      },
      defaults: {
        eyebrow: "Featured Products",
        headingLead: "Explore Our",
        headingTail: "SAP Solutions",
        description: "A complete ecosystem of SAP products to simplify, integrate and grow your business.",
      },
    }),
    defineSection({
      key: "explorer",
      label: "Product explorer",
      description: "Searchable catalogue preview. Product data comes from the verified catalogue.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 80, required: true }),
      },
      defaults: { eyebrow: "Our Products", heading: "Explore our SAP products" },
    }),
    defineSection({
      key: "services",
      label: "Services",
      description: "Managed hosting overview with the capability index.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 260, rows: 3, required: true }),
        image: field.image("Image", { required: true }),
        badgeTitle: field.text("Badge title", { max: 50 }),
        badgeText: field.text("Badge text", { max: 90 }),
        capabilities: field.list(
          "Capabilities",
          "Capability",
          {
            title: field.text("Title", { max: 60, required: true }),
            description: field.textarea("Description", { max: 200, rows: 2, required: true }),
            href: field.link("Destination", { required: true }),
          },
          { required: true, minItems: 1, maxItems: 6 }
        ),
        ctaLabel: field.text("Button label", { max: 40, required: true }),
        ctaHref: field.link("Button destination", { required: true }),
      },
      defaults: {
        eyebrow: "Our Services",
        heading: "Reliable SAP hosting & managed services",
        description:
          "Infrastructure, access and Basis administration handled by one team — so your consultants and business users can focus on SAP itself.",
        image: "/images/services/services-sap-glass.png",
        badgeTitle: "Support, 365 days a year",
        badgeText: "Technical Basis team on call around the clock.",
        capabilities: [
          {
            title: "Cloud & on-premises hosting",
            description: "SAP landscapes provisioned on cloud infrastructure or dedicated on-premises servers, sized to the workload.",
            href: "/solutions",
          },
          {
            title: "Secure remote access",
            description: "SSL-secured access to SAP GUI and Fiori environments for your consultants and project teams.",
            href: "/solutions#remote-server-access",
          },
          {
            title: "24×7 Basis support",
            description: "Round-the-clock technical Basis administration, monitoring and maintenance of the hosted systems.",
            href: "/services",
          },
          {
            title: "Backup & recovery",
            description: "Scheduled backups and restoration procedures to keep project data recoverable.",
            href: "/services#backup-dr",
          },
        ],
        ctaLabel: "Explore all services",
        ctaHref: "/services",
      },
    }),
    defineSection({
      key: "about",
      label: "About",
      description: "Company story, milestones and verified metrics.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 50, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 320, rows: 3, required: true }),
        milestones: field.list(
          "Milestones",
          "Milestone",
          { year: field.text("Year", { max: 12, required: true }), text: field.text("Text", { max: 120, required: true }) },
          { maxItems: 6 }
        ),
        image: field.image("Image", { required: true }),
        metrics: field.list(
          "Metrics",
          "Metric",
          { value: field.text("Value", { max: 12, required: true }), label: field.text("Label", { max: 40, required: true }) },
          { maxItems: 3, help: "Only publish figures the company has verified." }
        ),
        ctaLabel: field.text("Button label", { max: 40, required: true }),
        ctaHref: field.link("Button destination", { required: true }),
      },
      defaults: {
        eyebrow: "About Saraswati Technologies",
        heading: "SAP infrastructure specialists since 2015",
        description:
          "A technology company focused on SAP hosting, cloud and server access, implementation, upgrades and integration — supported by a technical team available around the clock.",
        milestones: [
          { year: "2015", text: "Began offering SAP hosting and remote server access." },
          { year: "2018", text: "Expanded SSL-encrypted remote access across Indian enterprise corridors." },
          { year: "2021", text: "Became an SAP PE Service Partner." },
          { year: "Today", text: "Cloud and on-premises SAP hosting with 24×7 technical Basis support." },
        ],
        image: "/images/company/about-office.png",
        metrics: COMPANY_METRICS.map((metric) => ({ value: metric.value, label: metric.label })),
        ctaLabel: "Our story",
        ctaHref: "/about",
      },
    }),
    defineSection({
      key: "testimonials",
      label: "Testimonials",
      description: "Heading around the verified client testimonials carousel.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        heading: field.text("Heading", { max: 90, required: true }),
        description: field.textarea("Description", { max: 240, rows: 2, required: true }),
        ctaLabel: field.text("Button label", { max: 40, required: true }),
        ctaHref: field.link("Button destination", { required: true }),
      },
      defaults: {
        eyebrow: "Customer proof",
        heading: "Trusted by SAP leaders and consulting teams",
        description:
          "Feedback from directors, SAP practice heads and executives who run their environments with Saraswati Technologies.",
        ctaLabel: "All client stories",
        ctaHref: "/reviews",
      },
    }),
    defineSection({
      key: "cta",
      label: "Closing call to action",
      description: "Mountain banner with the primary enquiry button and the support phone number.",
      fields: {
        eyebrow: field.text("Eyebrow", { max: 40, required: true }),
        title: field.text("Title", { max: 80, required: true }),
        description: field.textarea("Description", { max: 220, rows: 2, required: true }),
        ctaLabel: field.text("Button label", { max: 32, required: true }),
        ctaHref: field.link("Button destination", { required: true }),
      },
      defaults: {
        eyebrow: "Start your SAP project",
        title: "Ready to transform your SAP journey?",
        description: "Tell us about your landscape. We'll recommend a secure, scalable SAP environment and the support around it.",
        ctaLabel: "Get a quote",
        ctaHref: "/contact",
      },
    }),
  ],
})
