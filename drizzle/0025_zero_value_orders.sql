-- Zero-value orders, and the demo product that produces them.
--
-- The purpose is to let the whole journey — cart, billing, order, document,
-- e-mail, admin — be exercised against real infrastructure without a gateway
-- being contacted and without anything being represented as paid.
--
-- Three decisions are encoded here.
--
--  1. **`confirmed` is not `paid`.** A zero-value order is complete and real,
--     but no money was received. Counting it as revenue would be wrong, so it
--     gets its own status and the difference survives into every query,
--     export and report rather than needing a special case at each one.
--
--  2. **`not_required` is not `created`.** There is no pending payment to
--     chase: none was ever due. A payment status that says "waiting" would
--     put these orders into reconciliation queues forever.
--
--  3. **`is_demo` is explicit, not inferred from a zero price.** A real
--     product could be free in a promotion and a demo product could be
--     mispriced; those are different claims and conflating them is how a test
--     article ends up in the public catalogue.
--
-- Every statement is idempotent: re-running changes nothing.

-- Postgres has no IF NOT EXISTS for enum values before 12; this is the
-- portable form and is safe to repeat.
DO $$ BEGIN
  ALTER TYPE "order_status" ADD VALUE IF NOT EXISTS 'confirmed';
EXCEPTION WHEN undefined_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TYPE "payment_status" ADD VALUE IF NOT EXISTS 'not_required';
EXCEPTION WHEN undefined_object THEN NULL; END $$;

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_demo" boolean DEFAULT false NOT NULL;
ALTER TABLE "orders"   ADD COLUMN IF NOT EXISTS "zero_value" boolean DEFAULT false NOT NULL;

-- A zero-value order must never carry a provider reference, and a priced order
-- must never claim it was free. The constraint says so rather than trusting
-- every future code path to remember.
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_zero_value_has_no_provider";
ALTER TABLE "orders" ADD CONSTRAINT "orders_zero_value_has_no_provider"
  CHECK (NOT "zero_value" OR ("payment_provider" = '' AND "total_amount" = 0));

-- The admin order list separates rehearsals from revenue, so that is the index.
CREATE INDEX IF NOT EXISTS "orders_zero_value_idx" ON "orders" ("zero_value", "created_at");
CREATE INDEX IF NOT EXISTS "products_is_demo_idx" ON "products" ("is_demo");
