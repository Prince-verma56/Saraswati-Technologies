CREATE TABLE "currencies" (
	"code" varchar(3) PRIMARY KEY NOT NULL,
	"name" varchar(60) NOT NULL,
	"symbol" varchar(8) NOT NULL,
	"locale" varchar(20) NOT NULL,
	"decimal_digits" smallint DEFAULT 2 NOT NULL,
	"minor_unit_digits" smallint DEFAULT 2 NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "currencies_code_is_iso" CHECK ("currencies"."code" ~ '^[A-Z]{3}$'),
	CONSTRAINT "currencies_decimal_digits_range" CHECK ("currencies"."decimal_digits" BETWEEN 0 AND 4),
	CONSTRAINT "currencies_minor_unit_digits_range" CHECK ("currencies"."minor_unit_digits" BETWEEN 0 AND 4)
);
--> statement-breakpoint
CREATE TABLE "currency_rate_history" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"target_code" varchar(3) NOT NULL,
	"base_code" varchar(3) NOT NULL,
	"previous_rate" numeric(20, 10),
	"new_rate" numeric(20, 10) NOT NULL,
	"effective_at" timestamp with time zone NOT NULL,
	"provenance" varchar(24) DEFAULT 'owner' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"changed_by_id" uuid,
	"changed_by_email" varchar(254),
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "currency_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"base_code" varchar(3) NOT NULL,
	"target_code" varchar(3) NOT NULL,
	"rate" numeric(20, 10) NOT NULL,
	"effective_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"provenance" varchar(24) DEFAULT 'owner' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"updated_by_id" uuid,
	"published_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "currency_rates_positive" CHECK ("currency_rates"."rate" > 0),
	CONSTRAINT "currency_rates_not_self" CHECK ("currency_rates"."base_code" <> "currency_rates"."target_code")
);
--> statement-breakpoint
CREATE TABLE "currency_settings" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"base_code" varchar(3) DEFAULT 'INR' NOT NULL,
	"default_display_code" varchar(3) DEFAULT 'INR' NOT NULL,
	"rate_validity_hours" integer DEFAULT 720 NOT NULL,
	"stale_rate_policy" varchar(24) DEFAULT 'show_with_notice' NOT NULL,
	"updated_by_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "currency_settings_single_row" CHECK ("currency_settings"."id" = true)
);
--> statement-breakpoint
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_base_code_currencies_code_fk" FOREIGN KEY ("base_code") REFERENCES "public"."currencies"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_target_code_currencies_code_fk" FOREIGN KEY ("target_code") REFERENCES "public"."currencies"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "currencies_enabled_order_idx" ON "currencies" USING btree ("is_enabled","display_order");--> statement-breakpoint
CREATE INDEX "currency_rate_history_target_idx" ON "currency_rate_history" USING btree ("target_code","changed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "currency_rates_pair_key" ON "currency_rates" USING btree ("base_code","target_code");--> statement-breakpoint
CREATE INDEX "currency_rates_status_idx" ON "currency_rates" USING btree ("status");--> statement-breakpoint
-- The four currencies the site offers today. INR is the base, so it is shown in
-- whole rupees exactly as the catalogue lists them; the rest carry two decimals.
INSERT INTO currencies (code, name, symbol, locale, decimal_digits, minor_unit_digits, is_enabled, display_order) VALUES
  ('INR', 'Indian Rupee',   '₹', 'en-IN', 0, 2, true, 0),
  ('USD', 'US Dollar',      '$', 'en-US', 2, 2, true, 1),
  ('EUR', 'Euro',           '€', 'en-IE', 2, 2, true, 2),
  ('GBP', 'Pound Sterling', '£', 'en-GB', 2, 2, true, 3)
ON CONFLICT (code) DO NOTHING;
--> statement-breakpoint
INSERT INTO currency_settings (id, base_code, default_display_code, rate_validity_hours, stale_rate_policy)
VALUES (true, 'INR', 'INR', 720, 'show_with_notice')
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
-- Rates carried over from the settings document, converted to this table's
-- convention: the stored value was rupees-per-unit, and the convention here is
-- target-units-per-rupee, so each is inverted exactly once.
--
-- They are marked `external_unverified`: the figures came from outside
-- reference sources, not from the business, and are pending sign-off. The admin
-- surfaces that, so nobody mistakes them for approved rates.
INSERT INTO currency_rates (base_code, target_code, rate, effective_at, status, provenance, notes)
SELECT
  'INR',
  (entry ->> 'code')::varchar(3),
  ROUND((1 / (entry ->> 'inrPerUnit')::numeric)::numeric, 10),
  COALESCE(NULLIF(s.data ->> 'currencyRatesUpdatedAt', '')::timestamptz, now()),
  'published',
  'external_unverified',
  'Carried over from the commerce settings document. Taken from an external reference and awaiting confirmation by the business.'
FROM site_settings s
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.data -> 'currencyRates', '[]'::jsonb)) AS entry
WHERE s.key = 'commerce'
  AND (entry ->> 'inrPerUnit')::numeric > 0
ON CONFLICT (base_code, target_code) DO NOTHING;
--> statement-breakpoint
INSERT INTO currency_rate_history (target_code, base_code, previous_rate, new_rate, effective_at, provenance, notes)
SELECT target_code, base_code, NULL, rate, effective_at, provenance, 'Initial import from the commerce settings document.'
FROM currency_rates;
