/**
 * Every transactional message the application can send.
 *
 * The catalogue is the single list of what exists: the sender takes a key from
 * here, an administrator edits the stored copy of it, and the test runner
 * offers exactly these. A message that is not in this list cannot be sent.
 *
 * Client-safe: no database, no Node imports, so the admin editor and the
 * server share one definition.
 *
 * Placeholders are `{{name}}`. They are substituted into an escaped layout —
 * never evaluated — so a template can carry no code.
 */

export const EMAIL_AUDIENCES = ["customer", "admin"] as const
export type EmailAudience = (typeof EMAIL_AUDIENCES)[number]

export interface EmailTemplateDefinition {
  key: string
  name: string
  description: string
  audience: EmailAudience
  subject: string
  preheader: string
  heading: string
  body: string
  ctaLabel: string
  ctaPath: string
  /** Placeholders this message uses, for the editor's reference and validation. */
  placeholders: string[]
  /** True when the invoice PDF is attached. */
  attachesInvoice?: boolean
}

/** Placeholders every message may use. */
const COMMON = ["customer_name", "company_name", "site_url", "year"]
const ORDER = [
  ...COMMON,
  "order_number",
  "order_date",
  "order_total",
  "order_status",
  "product_summary",
  "payment_mode",
]

export const EMAIL_TEMPLATES: EmailTemplateDefinition[] = [
  /* ── Enquiries ───────────────────────────────────────────────────────── */
  {
    key: "enquiry_received",
    name: "Enquiry received (customer)",
    description: "Confirms a contact-form submission and sets the reply expectation.",
    audience: "customer",
    subject: "We have your enquiry — {{reference}}",
    preheader: "Our team will come back to you shortly.",
    heading: "Thank you for getting in touch",
    body:
      "Hello {{customer_name}},\n\n" +
      "We have received your enquiry and our team is reviewing it. Someone will come back to you with the detail you asked for.\n\n" +
      "Your reference is {{reference}}. Please quote it if you contact us about this enquiry.",
    ctaLabel: "Browse SAP systems",
    ctaPath: "/products",
    placeholders: [...COMMON, "reference", "interest"],
  },
  {
    key: "enquiry_admin",
    name: "New enquiry (team)",
    description: "Tells the team an enquiry has arrived, with who sent it.",
    audience: "admin",
    subject: "New enquiry {{reference}} from {{customer_name}}",
    preheader: "A new enquiry is waiting in the admin inbox.",
    heading: "New enquiry received",
    body:
      "{{customer_name}} has sent an enquiry through the website.\n\n" +
      "Reference {{reference}}. The full message and contact details are in the admin inbox.",
    ctaLabel: "Open the enquiry",
    ctaPath: "/admin/enquiries",
    placeholders: [...COMMON, "reference", "customer_email", "interest"],
  },

  /* ── Quotation requests (the /checkout flow) ─────────────────────────── */
  {
    key: "requisition_received",
    name: "Quote request received (customer)",
    description: "Confirms a SAP environment request and lists what was asked for.",
    audience: "customer",
    subject: "Your SAP environment request — {{reference}}",
    preheader: "We have your request and will come back with options and a price.",
    heading: "Your request has been received",
    body:
      "Hello {{customer_name}},\n\n" +
      "Thank you for your request. Our team will review the systems you selected and come back to you with options and a price.\n\n" +
      "Your reference is {{reference}}. No payment is required at this stage.",
    ctaLabel: "View the catalogue",
    ctaPath: "/products",
    placeholders: [...COMMON, "reference", "product_summary", "order_total"],
  },
  {
    key: "requisition_admin",
    name: "New quote request (team)",
    description: "Tells the team a SAP environment request has arrived.",
    audience: "admin",
    subject: "New SAP request {{reference}} — {{order_total}}",
    preheader: "A new environment request is waiting.",
    heading: "New SAP environment request",
    body:
      "{{customer_name}} has requested a SAP environment.\n\n" +
      "Reference {{reference}}. Listed total {{order_total}}. The configuration and contact details are in the admin inbox.",
    ctaLabel: "Open the request",
    ctaPath: "/admin/enquiries",
    placeholders: [...COMMON, "reference", "customer_email", "product_summary", "order_total"],
  },

  /* ── Orders ──────────────────────────────────────────────────────────── */
  {
    key: "order_created",
    name: "Order created",
    description: "Sent when an order is placed and payment has not completed yet.",
    audience: "customer",
    subject: "Order {{order_number}} received",
    preheader: "We have your order. Payment is the next step.",
    heading: "Your order has been created",
    body:
      "Hello {{customer_name}},\n\n" +
      "Your order {{order_number}} has been created on {{order_date}}. It is awaiting payment.\n\n" +
      "Nothing is provisioned until payment is confirmed.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token"],
  },
  {
    key: "payment_successful",
    name: "Payment successful",
    description: "Confirms a verified payment and that the order is moving.",
    audience: "customer",
    subject: "Payment received for order {{order_number}}",
    preheader: "Your payment is confirmed and your order is being prepared.",
    heading: "Payment received",
    body:
      "Hello {{customer_name}},\n\n" +
      "We have received {{order_total}} for order {{order_number}}. Payment reference {{payment_reference}}.\n\n" +
      "Our team will begin preparing your environment and will be in touch about access.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "payment_reference"],
  },
  {
    key: "payment_pending",
    name: "Payment pending",
    description: "Sent when a payment has been started but not yet confirmed.",
    audience: "customer",
    subject: "Payment pending for order {{order_number}}",
    preheader: "Your payment has not been confirmed yet.",
    heading: "Your payment is still pending",
    body:
      "Hello {{customer_name}},\n\n" +
      "Your payment for order {{order_number}} has not been confirmed yet. Some methods take a little time to clear.\n\n" +
      "We will e-mail you as soon as it completes. Nothing further is needed from you right now.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "payment_reference"],
  },
  {
    key: "payment_failed",
    name: "Payment failed",
    description: "Tells the customer a payment did not go through and what to do.",
    audience: "customer",
    subject: "Payment could not be completed — order {{order_number}}",
    preheader: "Your payment did not go through. Your order is still held.",
    heading: "Your payment did not go through",
    body:
      "Hello {{customer_name}},\n\n" +
      "The payment for order {{order_number}} could not be completed. {{failure_reason}}\n\n" +
      "Your order is still held and nothing has been charged. You can try again, or reply to this message and we will help.",
    ctaLabel: "Try payment again",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "failure_reason"],
  },
  {
    key: "payment_cancelled",
    name: "Payment cancelled",
    description: "Confirms the customer cancelled before paying.",
    audience: "customer",
    subject: "Order {{order_number}} cancelled",
    preheader: "Your order was cancelled and nothing was charged.",
    heading: "Your order has been cancelled",
    body:
      "Hello {{customer_name}},\n\n" +
      "Order {{order_number}} has been cancelled. Nothing has been charged.\n\n" +
      "If this was not intended, reply to this message and we will restore it for you.",
    ctaLabel: "Browse SAP systems",
    ctaPath: "/products",
    placeholders: [...ORDER, "order_token"],
  },
  {
    key: "invoice_issued",
    name: "Invoice issued",
    description: "Delivers the invoice PDF for an order.",
    audience: "customer",
    subject: "Invoice {{invoice_number}} for order {{order_number}}",
    preheader: "Your invoice is attached as a PDF.",
    heading: "Your invoice",
    body:
      "Hello {{customer_name}},\n\n" +
      "Invoice {{invoice_number}} for order {{order_number}} is attached to this message as a PDF.\n\n" +
      "Please keep it for your records.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "invoice_number", "invoice_date"],
    attachesInvoice: true,
  },
  {
    key: "order_status_updated",
    name: "Order status updated",
    description: "Tells the customer their order has moved to a new state.",
    audience: "customer",
    subject: "Order {{order_number}} is now {{order_status}}",
    preheader: "There is an update on your order.",
    heading: "An update on your order",
    body:
      "Hello {{customer_name}},\n\n" +
      "Order {{order_number}} is now {{order_status}}.\n\n" +
      "{{status_note}}",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "status_note"],
  },
  {
    key: "order_admin",
    name: "New order (team)",
    description: "Tells the team an order has been placed.",
    audience: "admin",
    subject: "New order {{order_number}} — {{order_total}}",
    preheader: "A new order is waiting in the admin panel.",
    heading: "New order placed",
    body:
      "{{customer_name}} has placed order {{order_number}} for {{order_total}}.\n\n" +
      "Status {{order_status}}. Payment mode {{payment_mode}}.",
    ctaLabel: "Open the order",
    ctaPath: "/admin/orders",
    placeholders: [...ORDER, "customer_email"],
  },

  /* ── Administrator accounts (these already existed, as plain text) ───── */
  {
    key: "admin_invite",
    name: "Administrator invitation",
    description: "Invites a new administrator to set their password.",
    audience: "admin",
    subject: "You have been invited to the {{company_name}} admin panel",
    preheader: "Set your password to activate your account.",
    heading: "You have been invited",
    body:
      "Hello {{customer_name}},\n\n" +
      "An administrator account has been created for you. Use the button below within 72 hours to set your password.\n\n" +
      "If you were not expecting this, you can ignore it and the invitation will expire.",
    ctaLabel: "Set your password",
    ctaPath: "{{action_url}}",
    placeholders: [...COMMON, "action_url"],
  },
  {
    key: "admin_password_reset",
    name: "Administrator password reset",
    description: "Sends a password reset link to an administrator.",
    audience: "admin",
    subject: "Reset your {{company_name}} admin password",
    preheader: "Use this link within 60 minutes.",
    heading: "Reset your password",
    body:
      "Hello {{customer_name}},\n\n" +
      "Use the button below within 60 minutes to choose a new password.\n\n" +
      "If you did not ask for this, ignore this message — your password will not change.",
    ctaLabel: "Choose a new password",
    ctaPath: "{{action_url}}",
    placeholders: [...COMMON, "action_url"],
  },
]

export const EMAIL_TEMPLATE_KEYS = EMAIL_TEMPLATES.map((template) => template.key)

export function templateDefinition(key: string): EmailTemplateDefinition | undefined {
  return EMAIL_TEMPLATES.find((template) => template.key === key)
}

/**
 * Notifications the application deliberately does NOT send.
 *
 * Recorded so the absence reads as a decision rather than an oversight.
 */
export const DELIBERATELY_ABSENT = [
  {
    key: "cart_item_added",
    reason:
      "E-mailing on every cart interaction is noise, not service. A reminder belongs to a delayed, consented workflow, not to the add-to-bag click.",
  },
  {
    key: "customer_welcome",
    reason:
      "There is no customer account system yet — checkout is guest-only — so there is no registration to welcome anyone to.",
  },
] as const
