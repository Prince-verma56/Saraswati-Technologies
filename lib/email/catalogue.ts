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

/**
 * The visual register of a message: which status token, which badge colour.
 * Declared here rather than in the renderer so the catalogue stays the one
 * description of what a message *is*, and an administrator editing copy cannot
 * turn a failure notice green.
 */
export const EMAIL_TONES = ["brand", "success", "pending", "danger", "demo"] as const
export type EmailTone = (typeof EMAIL_TONES)[number]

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
  /** Status colouring. Defaults to the neutral brand tone. */
  tone?: EmailTone
  /** Small label above the heading, e.g. "Order ST-ORD-000042". */
  eyebrow?: string
  /** Status badges shown under the heading, e.g. "Payment successful". */
  badges?: { label: string; tone: EmailTone }[]
  /** True when the message shows the system cards and the pricing summary. */
  showsOrder?: boolean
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
    tone: "success",
    eyebrow: "Enquiry {{reference}}",
    badges: [{ label: "Enquiry received", tone: "success" }],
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
    tone: "brand",
    eyebrow: "Enquiry {{reference}}",
    badges: [{ label: "New enquiry", tone: "brand" }, { label: "Action needed", tone: "pending" }],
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
    placeholders: [...COMMON, "reference", "product_summary", "order_total", "submitted_at"],
    tone: "success",
    eyebrow: "Request {{reference}}",
    badges: [{ label: "Request received", tone: "success" }],
    showsOrder: true,
  },
  {
    key: "requisition_admin",
    name: "New quote request (team)",
    description: "Tells the team a SAP environment request has arrived.",
    audience: "admin",
    subject: "New SAP request {{reference}} — {{customer_name}}",
    preheader: "A new environment request is waiting in the admin panel.",
    heading: "New SAP Request Received",
    body:
      "{{customer_name}} has requested a SAP environment through the website.\n\n" +
      "This is a request for a quote, not a paid order — nothing has been charged and nothing is provisioned. The systems asked for and the full contact details are below.",
    ctaLabel: "View request in admin",
    ctaPath: "/admin/enquiries",
    placeholders: [
      ...COMMON,
      "reference",
      "customer_email",
      "customer_phone",
      "customer_company",
      "customer_location",
      "submitted_at",
      "product_summary",
      "order_total",
    ],
    tone: "brand",
    eyebrow: "Request {{reference}}",
    badges: [{ label: "New request", tone: "brand" }, { label: "Awaiting quote", tone: "pending" }],
    showsOrder: true,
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
    tone: "pending",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "Payment pending", tone: "pending" }],
    showsOrder: true,
  },
  {
    key: "payment_successful",
    name: "Payment successful (with invoice)",
    description:
      "Confirms a verified payment, lists what was bought, and carries the invoice PDF. The one message a paid order sends.",
    audience: "customer",
    subject: "Payment received for order {{order_number}}",
    preheader: "Your payment is confirmed and your invoice is attached.",
    heading: "Payment Successfully Received",
    body:
      "Hello {{customer_name}},\n\n" +
      "We have received {{order_total}} for order {{order_number}}. Payment reference {{payment_reference}}.\n\n" +
      "Your invoice is attached to this message as a PDF. Please keep it for your records.\n\n" +
      "Our team will begin preparing your environment and will be in touch about access.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "payment_reference", "invoice_number"],
    tone: "success",
    eyebrow: "Order {{order_number}}",
    badges: [
      { label: "Payment successful", tone: "success" },
      { label: "Order confirmed", tone: "success" },
      { label: "Invoice attached", tone: "success" },
    ],
    showsOrder: true,
    // The invoice rides with the confirmation rather than arriving as a second
    // message about the same event. `invoice_issued` remains for the case the
    // document is genuinely issued later.
    attachesInvoice: true,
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
    tone: "pending",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "Payment pending", tone: "pending" }],
    showsOrder: true,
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
    tone: "danger",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "Payment failed", tone: "danger" }, { label: "Nothing charged", tone: "brand" }],
    showsOrder: true,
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
    tone: "brand",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "Order cancelled", tone: "brand" }, { label: "Nothing charged", tone: "brand" }],
    showsOrder: true,
  },
  {
    key: "invoice_issued",
    name: "Invoice issued separately",
    description:
      "Delivers an invoice issued after the payment confirmation has already gone out. Not sent when the invoice was attached to that confirmation.",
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
    tone: "success",
    eyebrow: "Invoice {{invoice_number}}",
    badges: [{ label: "Invoice attached", tone: "success" }],
    showsOrder: true,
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
    tone: "brand",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "Status updated", tone: "brand" }],
    showsOrder: true,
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
    tone: "brand",
    eyebrow: "Order {{order_number}}",
    badges: [{ label: "New order", tone: "brand" }],
    showsOrder: true,
  },

  {
    key: "order_zero_value",
    name: "Zero-value order confirmed",
    description:
      "Confirms an order that cost nothing. Never says a payment succeeded, because none was taken.",
    audience: "customer",
    subject: "[Demo] Order {{order_number}} confirmed — no payment required",
    preheader: "Nothing was charged. Your order summary is attached.",
    heading: "Your demo order is confirmed",
    body:
      "Hello {{customer_name}},\n\n" +
      "Order {{order_number}} has been confirmed. This is a zero-value demo order: nothing was payable, no payment provider was contacted, and no money was taken from you.\n\n" +
      "The attached document is an order summary, not a tax invoice.",
    ctaLabel: "View your order",
    ctaPath: "/orders/{{order_token}}",
    placeholders: [...ORDER, "order_token", "document_number"],
    tone: "brand",
    eyebrow: "Order {{order_number}}",
    badges: [
      { label: "Confirmed", tone: "success" },
      { label: "No payment required", tone: "brand" },
    ],
    showsOrder: true,
    attachesInvoice: true,
  },

  /* ── Customer accounts ───────────────────────────────────────────────── */
  {
    key: "customer_verify",
    name: "Verify your e-mail address",
    description: "Sent at registration. The account cannot sign in until the link is used.",
    audience: "customer",
    subject: "Verify Your Saraswati Technologies Account",
    preheader: "One click confirms your e-mail address.",
    heading: "Confirm your e-mail address",
    body:
      "Hello {{customer_name}},\n\n" +
      "Thank you for creating an account with {{company_name}}. We need to confirm that this address belongs to you before you can sign in.\n\n" +
      "This link expires in {{expires_in}}. If you did not create an account, you can ignore this message and nothing further will happen.",
    ctaLabel: "Verify my e-mail",
    ctaPath: "{{action_url}}",
    placeholders: [...COMMON, "action_url", "expires_in"],
    tone: "brand",
    eyebrow: "Account",
    badges: [{ label: "Action needed", tone: "pending" }],
  },
  {
    key: "customer_welcome",
    name: "Welcome (after verification)",
    description: "Confirms the address is verified and the account is ready.",
    audience: "customer",
    subject: "Your Saraswati Technologies account is ready",
    preheader: "Your e-mail address is confirmed.",
    heading: "Your account is ready",
    body:
      "Hello {{customer_name}},\n\n" +
      "Your e-mail address is confirmed and your account is active. You can now sign in to track your orders and download your invoices.\n\n" +
      "If you need anything, reply to this message and a person will read it.",
    ctaLabel: "Sign in",
    ctaPath: "/sign-in",
    placeholders: [...COMMON],
    tone: "success",
    eyebrow: "Account",
    badges: [{ label: "Verified", tone: "success" }],
  },
  {
    key: "customer_password_reset",
    name: "Password reset link",
    description: "Sent when a password reset is requested. Single-use, short-lived.",
    audience: "customer",
    subject: "Reset Your Saraswati Technologies Password",
    preheader: "Use this link within {{expires_in}}.",
    heading: "Reset your password",
    body:
      "Hello {{customer_name}},\n\n" +
      "Someone asked to reset the password for the {{company_name}} account registered to this address. Use the button below within {{expires_in}} to choose a new one.\n\n" +
      "If that was not you, ignore this message. Your password will not change, and nobody can use this link without opening it from your inbox.",
    ctaLabel: "Choose a new password",
    ctaPath: "{{action_url}}",
    placeholders: [...COMMON, "action_url", "expires_in"],
    tone: "pending",
    eyebrow: "Account security",
    badges: [{ label: "Password reset", tone: "pending" }],
  },
  {
    key: "customer_password_changed",
    name: "Password changed",
    description: "Security notice after a password change or completed reset.",
    audience: "customer",
    subject: "Your Saraswati Technologies password was changed",
    preheader: "A security notice about your account.",
    heading: "Your password was changed",
    body:
      "Hello {{customer_name}},\n\n" +
      "The password for your {{company_name}} account has just been changed, and every device that was signed in has been signed out.\n\n" +
      "If this was you, nothing more is needed. If it was not, reset your password immediately and contact us — we will secure the account with you.",
    ctaLabel: "Reset your password",
    ctaPath: "/forgot-password",
    placeholders: [...COMMON],
    tone: "pending",
    eyebrow: "Account security",
    badges: [{ label: "Security notice", tone: "pending" }],
  },
  {
    key: "customer_duplicate_registration",
    name: "Registration attempt on an existing account",
    description:
      "Sent when someone tries to register with an address that already has a verified account. Tells the owner, who is the only person entitled to know.",
    audience: "customer",
    subject: "Someone tried to create an account with your e-mail",
    preheader: "Your existing account was not changed.",
    heading: "An account already exists for this address",
    body:
      "Hello {{customer_name}},\n\n" +
      "Someone just tried to create a {{company_name}} account using this e-mail address. You already have one, so nothing was created and nothing about your account has changed.\n\n" +
      "If that was you, simply sign in instead. If you cannot remember your password, you can reset it.",
    ctaLabel: "Sign in",
    ctaPath: "/sign-in",
    placeholders: [...COMMON],
    tone: "brand",
    eyebrow: "Account security",
    badges: [{ label: "No action taken", tone: "brand" }],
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
    tone: "brand",
    eyebrow: "Administrator access",
    badges: [{ label: "Invitation", tone: "brand" }],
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
    tone: "pending",
    eyebrow: "Administrator access",
    badges: [{ label: "Password reset", tone: "pending" }],
  },
]

export const EMAIL_TEMPLATE_KEYS = EMAIL_TEMPLATES.map((template) => template.key)

/**
 * The definition for a key, or undefined.
 *
 * A blocked key is refused here rather than merely missing from the list, so
 * that adding a `cart_item_added` row to the templates table by hand still
 * sends nothing: every sender resolves its template through this function.
 */
export function templateDefinition(key: string): EmailTemplateDefinition | undefined {
  if (BLOCKED.has(key)) return undefined
  return EMAIL_TEMPLATES.find((template) => template.key === key)
}

/**
 * Notifications the application deliberately does NOT send, and cannot be made
 * to send.
 *
 * This is not a to-do list. Cart and browsing activity is noise: a message for
 * every add-to-bag, quantity change or page view trains people to ignore the
 * messages that matter, and the ones that matter here carry invoices. The
 * absence is enforced, not merely documented — `templateDefinition` refuses
 * these keys, so no sender, seed or administrator toggle can bring one back
 * without a deliberate change to this file.
 */
export const DELIBERATELY_ABSENT = [
  {
    key: "cart_item_added",
    reason:
      "E-mailing on every cart interaction is noise, not service. A reminder belongs to a delayed, consented workflow, not to the add-to-bag click.",
  },
  {
    key: "cart_item_removed",
    reason: "Removing something from a bag is not news. Nothing has been promised and nothing is owed.",
  },
  {
    key: "cart_updated",
    reason:
      "Quantity, access duration and user-count changes are a person thinking, not a business event. The figures are re-priced on the server at checkout, which is when they matter.",
  },
  {
    key: "checkout_opened",
    reason: "Opening the checkout page commits to nothing. An e-mail about it would be a nudge, not a notification.",
  },
  {
    key: "product_viewed",
    reason: "Browsing is not an event anyone asked to be e-mailed about.",
  },
] as const

/**
 * `customer_welcome` used to be on this list, because checkout was guest-only
 * and there was no registration to welcome anyone to. Customer accounts exist
 * now, so the message has a real event behind it and has become a template.
 * The cart and browsing entries above are different in kind: they are refused
 * on their merits, not for want of a feature.
 */
const BLOCKED = new Set<string>(DELIBERATELY_ABSENT.map((entry) => entry.key))

/** Why a key is refused, or undefined if it is not blocked. */
export function blockedReason(key: string): string | undefined {
  return DELIBERATELY_ABSENT.find((entry) => entry.key === key)?.reason
}
