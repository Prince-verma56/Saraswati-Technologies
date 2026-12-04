ALTER TABLE "services" ADD COLUMN "tax_rate_percent" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "tax_inclusive" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "product_pricing" ADD COLUMN "tax_rate_percent" integer;--> statement-breakpoint
ALTER TABLE "product_pricing" ADD COLUMN "tax_inclusive" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- Every product page on the company's own store shows a GST line, and across
-- six sampled pages the stated GST was exactly `price - price / 1.18`. The
-- rate is recorded here so the line is computed from whatever price is current
-- rather than held as copied text that goes stale when a price is edited.
UPDATE product_pricing
SET tax_rate_percent = 18, tax_inclusive = true
WHERE price_amount IS NOT NULL AND pricing_mode IN ('fixed', 'from') AND tax_rate_percent IS NULL;
--> statement-breakpoint
-- The two tax lines imported verbatim are cleared: the computed line now
-- produces the same figures and keeps doing so after a price change.
UPDATE product_pricing SET tax_display_text = ''
WHERE product_slug IN ('sap-business-one-2608', 'sap-learning-hub-partner-edition');
