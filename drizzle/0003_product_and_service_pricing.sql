CREATE TABLE "product_pricing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_slug" varchar(160) NOT NULL,
	"pricing_mode" varchar(16) DEFAULT 'quote' NOT NULL,
	"price_amount" integer,
	"currency" varchar(3) DEFAULT 'INR' NOT NULL,
	"price_label" varchar(60) DEFAULT '' NOT NULL,
	"billing_period" varchar(60) DEFAULT '' NOT NULL,
	"tax_display_text" varchar(160) DEFAULT '' NOT NULL,
	"pricing_notes" text DEFAULT '' NOT NULL,
	"variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"show_price" boolean DEFAULT true NOT NULL,
	"valid_until" date,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "pricing_mode" varchar(16) DEFAULT 'quote' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "price_amount" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "currency" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "price_label" varchar(60) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "billing_period" varchar(60) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "tax_display_text" varchar(160) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "pricing_description" varchar(240) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "show_price" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_pricing_slug_key" ON "product_pricing" USING btree ("product_slug");--> statement-breakpoint
CREATE INDEX "product_pricing_mode_idx" ON "product_pricing" USING btree ("pricing_mode");