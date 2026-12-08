-- Subscription configuration and discount coupons.
--
-- `product_pricing.subscription` is added with a disabled default, so every
-- existing product keeps exactly the purchase panel it has today and only a
-- product an administrator explicitly configures is sold by duration × users.
-- The per-user monthly amount inside it stays null until someone sets one:
-- a subscription total is never rendered from a figure nobody verified.
ALTER TABLE "product_pricing"
  ADD COLUMN "subscription" jsonb DEFAULT '{"enabled":false,"unitAmount":null,"unitLabel":"authorized user","minUsers":1,"maxUsers":100,"defaultUsers":1,"terms":[{"months":1,"discountPercent":0,"published":true},{"months":3,"discountPercent":5,"published":true},{"months":6,"discountPercent":10,"published":true}],"note":""}'::jsonb NOT NULL;
--> statement-breakpoint

-- Coupons. Validated on the server only; `redeemed_count` is advanced by the
-- server when a request that carries the code is stored, never by the browser.
CREATE TABLE "coupons" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" varchar(40) NOT NULL,
  "description" varchar(160) DEFAULT '' NOT NULL,
  "discount_type" varchar(10) DEFAULT 'percent' NOT NULL,
  "discount_value" integer NOT NULL,
  "starts_on" date,
  "expires_on" date,
  "product_slugs" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "duration_months" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "min_subtotal" integer,
  "max_redemptions" integer,
  "redeemed_count" integer DEFAULT 0 NOT NULL,
  "stackable" boolean DEFAULT false NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "notes" text DEFAULT '' NOT NULL,
  "created_by_id" uuid,
  "updated_by_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "coupons_discount_type_check" CHECK ("discount_type" IN ('percent', 'fixed')),
  CONSTRAINT "coupons_discount_value_check" CHECK ("discount_value" > 0),
  CONSTRAINT "coupons_percent_range_check" CHECK ("discount_type" <> 'percent' OR "discount_value" <= 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "coupons_code_key" ON "coupons" USING btree ("code");--> statement-breakpoint
CREATE INDEX "coupons_active_idx" ON "coupons" USING btree ("active");--> statement-breakpoint
CREATE INDEX "coupons_expires_idx" ON "coupons" USING btree ("expires_on");
