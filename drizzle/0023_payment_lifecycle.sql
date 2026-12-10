-- Payment lifecycle: what the customer was actually charged, and the working
-- behind it.
--
-- The order tables already held the rupee figures. Three things were missing
-- once a second gateway entered the picture:
--
--  1. **The charged amount is not always the priced amount.** INR stays
--     canonical and `total_amount` is the figure of record, but a provider
--     that cannot take INR from a particular buyer is paid in another
--     currency. The currency, the minor-unit amount, the rate, where the rate
--     came from and when it took effect are stored together, so "why was this
--     customer charged $X?" is answerable from the order alone — long after
--     today's published rate has moved.
--
--  2. **A full billing address.** Place of supply already decided the tax
--     treatment; an invoice also needs the address it is billed to.
--
--  3. **Partial refunds and webhook idempotency.** A refund is an amount, not
--     a flag. A webhook is processed once: `processed_at` marks that it has
--     been acted on, so a replay is a no-op rather than a second capture.
--
-- Every statement is idempotent: re-running changes nothing.

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "billing_address" text DEFAULT '' NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "billing_city" varchar(120) DEFAULT '' NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "billing_postal_code" varchar(20) DEFAULT '' NOT NULL;

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_currency" varchar(3) DEFAULT 'INR' NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_amount_minor" integer DEFAULT 0 NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "exchange_rate" numeric(20, 10);
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "exchange_rate_provenance" varchar(24) DEFAULT '' NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "exchange_rate_effective_at" timestamp with time zone;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "pricing_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_provider" varchar(16) DEFAULT '' NOT NULL;

-- A charge must never be recorded as negative, and a rate of zero would make
-- the converted amount meaningless rather than merely wrong.
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_payment_amount_non_negative";
ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_amount_non_negative"
  CHECK ("payment_amount_minor" >= 0);
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_exchange_rate_positive";
ALTER TABLE "orders" ADD CONSTRAINT "orders_exchange_rate_positive"
  CHECK ("exchange_rate" IS NULL OR "exchange_rate" > 0);

ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "refunded_amount" integer DEFAULT 0 NOT NULL;
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone;
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_refund_within_amount";
ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_within_amount"
  CHECK ("refunded_amount" >= 0 AND "refunded_amount" <= "amount");

ALTER TABLE "payment_events" ADD COLUMN IF NOT EXISTS "provider" varchar(16) DEFAULT 'razorpay' NOT NULL;
ALTER TABLE "payment_events" ADD COLUMN IF NOT EXISTS "processed_at" timestamp with time zone;

-- Unprocessed events are what a retry sweep looks for, so that is the index.
CREATE INDEX IF NOT EXISTS "payment_events_unprocessed_idx"
  ON "payment_events" ("provider", "created_at") WHERE "processed_at" IS NULL;

CREATE INDEX IF NOT EXISTS "orders_provider_idx" ON "orders" ("payment_provider");
