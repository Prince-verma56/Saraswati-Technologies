-- Product configuration, orders, payments, invoices, e-mail and homepage slots.
--
-- Additive only. Nothing existing is dropped or rewritten: `product_pricing`
-- keeps its `variants` and `subscription` columns, and a product goes on using
-- them until an administrator switches it to the matrix.

CREATE TYPE "order_mode" AS ENUM ('demo', 'live');--> statement-breakpoint
CREATE TYPE "order_status" AS ENUM ('draft','pending_payment','payment_processing','paid','processing','provisioning','completed','failed','cancelled','refunded');--> statement-breakpoint
CREATE TYPE "payment_status" AS ENUM ('created','authorized','captured','failed','cancelled','refunded','simulated');--> statement-breakpoint
CREATE TYPE "email_status" AS ENUM ('queued','sent','failed','skipped');--> statement-breakpoint

-- ── Product configuration ────────────────────────────────────────────────────
CREATE TABLE "product_durations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "product_slug" varchar(160) NOT NULL,
  "months" integer NOT NULL,
  "label" varchar(60) NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "product_durations_months_check" CHECK ("months" > 0 AND "months" <= 120)
);--> statement-breakpoint
CREATE UNIQUE INDEX "product_durations_slug_months_key" ON "product_durations" USING btree ("product_slug","months");--> statement-breakpoint
CREATE INDEX "product_durations_slug_idx" ON "product_durations" USING btree ("product_slug","position");--> statement-breakpoint

CREATE TABLE "product_user_tiers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "product_slug" varchar(160) NOT NULL,
  "users" integer NOT NULL,
  "label" varchar(60) NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "product_user_tiers_users_check" CHECK ("users" > 0 AND "users" <= 100000)
);--> statement-breakpoint
CREATE UNIQUE INDEX "product_user_tiers_slug_users_key" ON "product_user_tiers" USING btree ("product_slug","users");--> statement-breakpoint
CREATE INDEX "product_user_tiers_slug_idx" ON "product_user_tiers" USING btree ("product_slug","position");--> statement-breakpoint

-- The price of a combination is stored, never derived: the business's own
-- figures are not linear in either axis.
CREATE TABLE "product_price_combinations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "product_slug" varchar(160) NOT NULL,
  "duration_id" uuid NOT NULL REFERENCES "product_durations"("id") ON DELETE CASCADE,
  "user_tier_id" uuid NOT NULL REFERENCES "product_user_tiers"("id") ON DELETE CASCADE,
  "amount" integer NOT NULL,
  "note" varchar(80) DEFAULT '' NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "product_price_combinations_amount_check" CHECK ("amount" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX "product_price_combinations_cell_key" ON "product_price_combinations" USING btree ("duration_id","user_tier_id");--> statement-breakpoint
CREATE INDEX "product_price_combinations_slug_idx" ON "product_price_combinations" USING btree ("product_slug");--> statement-breakpoint

-- How a product is configured. 'legacy' keeps today's fused variant list, so
-- every existing product behaves exactly as it does now until it is converted.
ALTER TABLE "product_pricing" ADD COLUMN "configuration_mode" varchar(16) DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_pricing" ADD CONSTRAINT "product_pricing_configuration_mode_check"
  CHECK ("configuration_mode" IN ('legacy','matrix','formula','flat'));--> statement-breakpoint

-- ── Orders ───────────────────────────────────────────────────────────────────
CREATE TABLE "orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "serial" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  "order_number" varchar(32) NOT NULL,
  "mode" "order_mode" NOT NULL,
  "status" "order_status" DEFAULT 'pending_payment' NOT NULL,
  "customer_name" varchar(120) NOT NULL,
  "customer_email" varchar(254) NOT NULL,
  "customer_phone" varchar(30) DEFAULT '' NOT NULL,
  "company" varchar(160) DEFAULT '' NOT NULL,
  "gstin" varchar(15) DEFAULT '' NOT NULL,
  "billing_country" varchar(80) DEFAULT '' NOT NULL,
  "billing_country_code" varchar(2) DEFAULT '' NOT NULL,
  "billing_state" varchar(120) DEFAULT '' NOT NULL,
  "billing_state_code" varchar(6) DEFAULT '' NOT NULL,
  "currency" varchar(3) DEFAULT 'INR' NOT NULL,
  "subtotal_amount" integer DEFAULT 0 NOT NULL,
  "discount_amount" integer DEFAULT 0 NOT NULL,
  "taxable_amount" integer DEFAULT 0 NOT NULL,
  "tax_amount" integer DEFAULT 0 NOT NULL,
  "total_amount" integer DEFAULT 0 NOT NULL,
  "tax_treatment" varchar(16) DEFAULT 'intra_state' NOT NULL,
  "tax_rate_percent" integer,
  "coupon_code" varchar(40) DEFAULT '' NOT NULL,
  "access_token" varchar(64) NOT NULL,
  "admin_notes" text DEFAULT '' NOT NULL,
  "placed_at" timestamp with time zone,
  "paid_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "orders_totals_check" CHECK ("total_amount" >= 0 AND "subtotal_amount" >= 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX "orders_number_key" ON "orders" USING btree ("order_number");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_access_token_key" ON "orders" USING btree ("access_token");--> statement-breakpoint
CREATE INDEX "orders_email_idx" ON "orders" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "orders_mode_idx" ON "orders" USING btree ("mode");--> statement-breakpoint

CREATE TABLE "order_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "position" integer DEFAULT 0 NOT NULL,
  "product_slug" varchar(160) NOT NULL,
  "product_title" varchar(200) NOT NULL,
  "deployment" varchar(40) DEFAULT '' NOT NULL,
  "duration_months" integer,
  "duration_label" varchar(60) DEFAULT '' NOT NULL,
  "user_count" integer,
  "user_label" varchar(60) DEFAULT '' NOT NULL,
  "instance_quantity" integer DEFAULT 1 NOT NULL,
  "unit_amount" integer NOT NULL,
  "line_subtotal" integer NOT NULL,
  "line_discount" integer DEFAULT 0 NOT NULL,
  "configuration" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "order_items_quantity_check" CHECK ("instance_quantity" > 0 AND "instance_quantity" <= 100)
);--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id","position");--> statement-breakpoint

CREATE TABLE "order_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "from_status" varchar(32),
  "to_status" varchar(32) NOT NULL,
  "note" text DEFAULT '' NOT NULL,
  "changed_by_id" uuid,
  "changed_by_name" varchar(160) DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX "order_events_order_idx" ON "order_events" USING btree ("order_id","created_at");--> statement-breakpoint

-- ── Payments ─────────────────────────────────────────────────────────────────
CREATE TABLE "payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "mode" "order_mode" NOT NULL,
  "provider" varchar(16) DEFAULT 'razorpay' NOT NULL,
  "status" "payment_status" DEFAULT 'created' NOT NULL,
  "provider_order_id" varchar(64),
  "provider_payment_id" varchar(64),
  "provider_signature" varchar(160),
  "amount" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'INR' NOT NULL,
  "method" varchar(32) DEFAULT '' NOT NULL,
  "error_code" varchar(64) DEFAULT '' NOT NULL,
  "error_description" text DEFAULT '' NOT NULL,
  "captured_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_order_key" ON "payments" USING btree ("provider_order_id");--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_payment_id_idx" ON "payments" USING btree ("provider_payment_id");--> statement-breakpoint

-- The unique provider event id is what makes webhook handling idempotent.
CREATE TABLE "payment_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid REFERENCES "orders"("id") ON DELETE SET NULL,
  "payment_id" uuid REFERENCES "payments"("id") ON DELETE SET NULL,
  "event" varchar(64) NOT NULL,
  "provider_event_id" varchar(128) NOT NULL,
  "signature_verified" boolean DEFAULT false NOT NULL,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "payment_events_provider_event_key" ON "payment_events" USING btree ("provider_event_id");--> statement-breakpoint
CREATE INDEX "payment_events_order_idx" ON "payment_events" USING btree ("order_id","created_at");--> statement-breakpoint

-- ── Invoices ─────────────────────────────────────────────────────────────────
CREATE TABLE "invoices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE RESTRICT,
  "kind" varchar(16) NOT NULL,
  "invoice_number" varchar(32) NOT NULL,
  "serial" integer NOT NULL,
  "financial_year" varchar(9) NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "snapshot" jsonb NOT NULL,
  "pdf_path" varchar(500) DEFAULT '' NOT NULL,
  "pdf_bytes" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "invoices_kind_check" CHECK ("kind" IN ('tax_invoice','demo'))
);--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_number_key" ON "invoices" USING btree ("invoice_number");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_order_key" ON "invoices" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "invoices_year_idx" ON "invoices" USING btree ("financial_year","serial");--> statement-breakpoint

CREATE TABLE "invoice_sequences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "kind" varchar(16) NOT NULL,
  "financial_year" varchar(9) NOT NULL,
  "next_serial" integer DEFAULT 1 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_sequences_key" ON "invoice_sequences" USING btree ("kind","financial_year");--> statement-breakpoint

-- ── E-mail ───────────────────────────────────────────────────────────────────
CREATE TABLE "email_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "key" varchar(48) NOT NULL,
  "name" varchar(120) NOT NULL,
  "description" varchar(240) DEFAULT '' NOT NULL,
  "subject" varchar(200) NOT NULL,
  "preheader" varchar(200) DEFAULT '' NOT NULL,
  "heading" varchar(200) DEFAULT '' NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "cta_label" varchar(60) DEFAULT '' NOT NULL,
  "cta_path" varchar(200) DEFAULT '' NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "internal" boolean DEFAULT false NOT NULL,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "email_templates_key_key" ON "email_templates" USING btree ("key");--> statement-breakpoint

CREATE TABLE "email_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "template_key" varchar(48) NOT NULL,
  "to_email" varchar(254) NOT NULL,
  "subject" varchar(200) NOT NULL,
  "status" "email_status" DEFAULT 'queued' NOT NULL,
  "dedupe_key" varchar(160) NOT NULL,
  "order_id" uuid,
  "provider_message_id" varchar(200) DEFAULT '' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "error" text DEFAULT '' NOT NULL,
  "context" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "email_log_dedupe_key" ON "email_log" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "email_log_status_idx" ON "email_log" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "email_log_order_idx" ON "email_log" USING btree ("order_id");--> statement-breakpoint

-- ── Homepage product slots ───────────────────────────────────────────────────
CREATE TABLE "homepage_product_slots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "section" varchar(32) NOT NULL,
  "position" integer NOT NULL,
  "product_slug" varchar(160) NOT NULL,
  "headline" varchar(160) DEFAULT '' NOT NULL,
  "highlighted" boolean DEFAULT false NOT NULL,
  "visible" boolean DEFAULT true NOT NULL,
  "image_ref" varchar(500) DEFAULT '' NOT NULL,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "homepage_slots_section_check" CHECK ("section" IN ('featured','major_platforms'))
);--> statement-breakpoint
CREATE UNIQUE INDEX "homepage_slots_section_position_key" ON "homepage_product_slots" USING btree ("section","position");--> statement-breakpoint
CREATE INDEX "homepage_slots_section_idx" ON "homepage_product_slots" USING btree ("section","position");
