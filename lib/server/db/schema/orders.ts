/**
 * Orders, payments and invoices.
 *
 * Two rules shape every table here.
 *
 * 1. **Demo and live are never confused.** `mode` is stored on the order, on
 *    the payment and in the invoice's own kind, and it is set by the server
 *    from configuration — a browser can never ask for one or the other. A demo
 *    order is a rehearsal: no money moves, no provisioning is triggered, and
 *    its document is watermarked and is not a tax invoice.
 *
 * 2. **Amounts are whole Indian rupees**, like every other figure in this
 *    codebase. Razorpay works in paise, so the conversion (×100) happens at
 *    that boundary and nowhere else.
 *
 * An order's lines carry a snapshot of what was bought — title, duration, user
 * count, unit price — so a later catalogue or price edit never rewrites
 * history.
 */
import { boolean, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core"
import { customers } from "./customers"
import { orderMode, orderStatus, paymentStatus } from "./enums"
import { createdAt, updatedAt } from "./columns"

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Monotonic per environment; the public number is derived from it. */
    serial: integer("serial").generatedAlwaysAsIdentity(),
    /** "ST-ORD-000001", or "ST-DEMO-000001" for a rehearsal. */
    orderNumber: varchar("order_number", { length: 32 }).notNull(),
    mode: orderMode("mode").notNull(),
    status: orderStatus("status").notNull().default("pending_payment"),

    // Who is buying. Guest checkout: the e-mail is the identity, and access to
    // the order is granted by a signed token rather than a password.
    /**
     * The account that placed it, when there was one.
     *
     * Nullable on purpose: guest checkout stays supported, and an order placed
     * before the buyer had an account must not be orphaned when they make one.
     * `set null` on delete keeps the order — a sale is a business record and
     * outlives the account that made it.
     */
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    customerEmail: varchar("customer_email", { length: 254 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 30 }).notNull().default(""),
    company: varchar("company", { length: 160 }).notNull().default(""),
    gstin: varchar("gstin", { length: 15 }).notNull().default(""),

    // Place of supply decides the tax treatment, so it is part of the order.
    billingAddress: text("billing_address").notNull().default(""),
    billingCity: varchar("billing_city", { length: 120 }).notNull().default(""),
    billingPostalCode: varchar("billing_postal_code", { length: 20 }).notNull().default(""),
    billingCountry: varchar("billing_country", { length: 80 }).notNull().default(""),
    billingCountryCode: varchar("billing_country_code", { length: 2 }).notNull().default(""),
    billingState: varchar("billing_state", { length: 120 }).notNull().default(""),
    billingStateCode: varchar("billing_state_code", { length: 6 }).notNull().default(""),

    /** The canonical pricing currency. Always INR: every figure below is rupees. */
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    /** Sum of the lines, before discount and tax. */
    subtotalAmount: integer("subtotal_amount").notNull().default(0),
    discountAmount: integer("discount_amount").notNull().default(0),
    /** Taxable value: subtotal − discount, with tax removed when inclusive. */
    taxableAmount: integer("taxable_amount").notNull().default(0),
    taxAmount: integer("tax_amount").notNull().default(0),
    totalAmount: integer("total_amount").notNull().default(0),
    /** intra_state (CGST+SGST) | inter_state (IGST) | export | exempt */
    taxTreatment: varchar("tax_treatment", { length: 16 }).notNull().default("intra_state"),
    taxRatePercent: integer("tax_rate_percent"),
    couponCode: varchar("coupon_code", { length: 40 }).notNull().default(""),

    /**
     * What the customer is actually charged, which is not always what the
     * order is priced in.
     *
     * INR is canonical and `total_amount` above is the figure of record. A
     * provider that cannot take INR from this buyer is paid in
     * `payment_currency` instead, and then all three of these are stored
     * together: a later question about why a customer was charged $X must be
     * answerable from the order alone, without re-deriving a rate that has
     * since changed. `payment_amount_minor` is in the payment currency's
     * minor unit (cents, paise) because that is what every provider's API
     * speaks, and rounding once, here, beats rounding at each boundary.
     */
    paymentCurrency: varchar("payment_currency", { length: 3 }).notNull().default("INR"),
    paymentAmountMinor: integer("payment_amount_minor").notNull().default(0),
    /** Units of payment currency per one rupee, as published when the order was placed. */
    exchangeRate: numeric("exchange_rate", { precision: 20, scale: 10 }),
    /** Where that rate came from: "owner" or "external_unverified". Never guessed. */
    exchangeRateProvenance: varchar("exchange_rate_provenance", { length: 24 }).notNull().default(""),
    exchangeRateEffectiveAt: timestamp("exchange_rate_effective_at", { withTimezone: true }),

    /**
     * Everything the total was computed from, frozen at placement: the tax
     * treatment, the per-line arithmetic, the coupon, the rate. The order rows
     * are the record; this is the working. A pricing change next month must
     * not make last month's order unexplainable.
     */
    pricingSnapshot: jsonb("pricing_snapshot").$type<Record<string, unknown>>().notNull().default({}),

    /** Which gateway the customer chose. Empty when none was needed. */
    paymentProvider: varchar("payment_provider", { length: 16 }).notNull().default(""),

    /**
     * Nothing was payable, so no gateway was contacted.
     *
     * Stored rather than derived from `total_amount = 0`, because the two can
     * come apart: a later correction could change the total, and this order
     * would still be one that never involved a payment. It is also what the
     * admin list filters on to separate rehearsals from revenue.
     */
    zeroValue: boolean("zero_value").notNull().default(false),

    /** Grants the buyer access to their own order without an account. */
    accessToken: varchar("access_token", { length: 64 }).notNull(),

    /** Internal only — never shown to the customer. */
    adminNotes: text("admin_notes").notNull().default(""),

    placedAt: timestamp("placed_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("orders_number_key").on(table.orderNumber),
    uniqueIndex("orders_access_token_key").on(table.accessToken),
    index("orders_email_idx").on(table.customerEmail),
    index("orders_customer_idx").on(table.customerId, table.createdAt),
    index("orders_status_idx").on(table.status, table.createdAt),
    index("orders_mode_idx").on(table.mode),
  ]
)

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),

    // Snapshot of the product as sold.
    productSlug: varchar("product_slug", { length: 160 }).notNull(),
    productTitle: varchar("product_title", { length: 200 }).notNull(),
    deployment: varchar("deployment", { length: 40 }).notNull().default(""),

    /** Null for a product that is not sold by duration. */
    durationMonths: integer("duration_months"),
    durationLabel: varchar("duration_label", { length: 60 }).notNull().default(""),
    /** Null for a product that is not sold by user count. */
    userCount: integer("user_count"),
    userLabel: varchar("user_label", { length: 60 }).notNull().default(""),
    /** How many separate instances of this configuration. */
    instanceQuantity: integer("instance_quantity").notNull().default(1),

    /** Price of one instance of this configuration, as sold. */
    unitAmount: integer("unit_amount").notNull(),
    lineSubtotal: integer("line_subtotal").notNull(),
    lineDiscount: integer("line_discount").notNull().default(0),

    /** Everything else about how this line was priced, kept verbatim. */
    configuration: jsonb("configuration").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index("order_items_order_idx").on(table.orderId, table.position)]
)

/** Append-only history of an order's status, for the admin timeline. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 32 }),
    toStatus: varchar("to_status", { length: 32 }).notNull(),
    note: text("note").notNull().default(""),
    /** Null when the server made the change (a webhook, say). */
    changedById: uuid("changed_by_id"),
    changedByName: varchar("changed_by_name", { length: 160 }).notNull().default(""),
    createdAt: createdAt(),
  },
  (table) => [index("order_events_order_idx").on(table.orderId, table.createdAt)]
)

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    mode: orderMode("mode").notNull(),
    /** "razorpay" | "paypal" | "demo". Kept as text: a provider is configuration, not schema. */
    provider: varchar("provider", { length: 16 }).notNull().default("razorpay"),
    status: paymentStatus("status").notNull().default("created"),

    /** Razorpay's order id, or a clearly-marked simulated one in demo mode. */
    providerOrderId: varchar("provider_order_id", { length: 64 }),
    providerPaymentId: varchar("provider_payment_id", { length: 64 }),
    /** Kept so a verification can be re-checked later. Never a secret. */
    providerSignature: varchar("provider_signature", { length: 160 }),

    /** In the payment currency's minor unit, as the provider states it. */
    amount: integer("amount").notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    method: varchar("method", { length: 32 }).notNull().default(""),

    /**
     * Refunded so far, in the same minor unit. A partial refund is normal, so
     * this is an amount rather than a flag; `status` only becomes "refunded"
     * once it reaches `amount`.
     */
    refundedAmount: integer("refunded_amount").notNull().default(0),

    errorCode: varchar("error_code", { length: 64 }).notNull().default(""),
    errorDescription: text("error_description").notNull().default(""),

    capturedAt: timestamp("captured_at", { withTimezone: true }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("payments_provider_order_key").on(table.providerOrderId),
    index("payments_order_idx").on(table.orderId),
    index("payments_payment_id_idx").on(table.providerPaymentId),
  ]
)

/**
 * Every provider callback, verified or not.
 *
 * `providerEventId` is unique: that is what makes webhook handling idempotent.
 * A retry of the same event cannot insert a second row, so it cannot advance an
 * order twice or send a second e-mail.
 */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
    /** Which gateway sent it, so one log serves both. */
    provider: varchar("provider", { length: 16 }).notNull().default("razorpay"),
    event: varchar("event", { length: 64 }).notNull(),
    providerEventId: varchar("provider_event_id", { length: 128 }).notNull(),
    /**
     * False means the signature did not check out. Such a row is stored and
     * then ignored: an unverified callback is evidence of something, but never
     * grounds to advance an order.
     */
    signatureVerified: boolean("signature_verified").notNull().default(false),
    /** Set once the event has been acted on, so a replay is a no-op. */
    processedAt: timestamp("processed_at", { withTimezone: true }),
    /** The provider's payload. Never contains our keys. */
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("payment_events_provider_event_key").on(table.providerEventId),
    index("payment_events_order_idx").on(table.orderId, table.createdAt),
  ]
)

/**
 * An issued document. Immutable: there is no update path in the service, and a
 * correction is a credit note, never a silent rewrite.
 *
 * `snapshot` holds everything the PDF renders — seller, buyer, lines, tax —
 * frozen at issue, so re-rendering years later cannot pick up today's settings.
 */
export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    /** tax_invoice (a real, paid document) | demo (a watermarked rehearsal) */
    kind: varchar("kind", { length: 16 }).notNull(),
    invoiceNumber: varchar("invoice_number", { length: 32 }).notNull(),
    serial: integer("serial").notNull(),
    /** Indian financial year, e.g. "2026-27". Numbering restarts each year. */
    financialYear: varchar("financial_year", { length: 9 }).notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    /** Where the rendered file lives, relative to the media root. */
    pdfPath: varchar("pdf_path", { length: 500 }).notNull().default(""),
    pdfBytes: integer("pdf_bytes").notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("invoices_number_key").on(table.invoiceNumber),
    uniqueIndex("invoices_order_key").on(table.orderId),
    index("invoices_year_idx").on(table.financialYear, table.serial),
  ]
)

/** Per financial year and kind, so demo numbering never consumes a real one. */
export const invoiceSequences = pgTable(
  "invoice_sequences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: varchar("kind", { length: 16 }).notNull(),
    financialYear: varchar("financial_year", { length: 9 }).notNull(),
    nextSerial: integer("next_serial").notNull().default(1),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("invoice_sequences_key").on(table.kind, table.financialYear)]
)
