CREATE TYPE "public"."product_type" AS ENUM('digital', 'physical', 'service');--> statement-breakpoint
CREATE TYPE "public"."fulfilment_status" AS ENUM('available', 'request_pricing', 'consultation_required', 'unavailable');--> statement-breakpoint
CREATE TYPE "public"."product_badge" AS ENUM('none', 'new', 'popular', 'best_seller');--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(160) NOT NULL,
	"sku" varchar(64),
	"title" varchar(200) NOT NULL,
	"subtitle" varchar(240) DEFAULT '' NOT NULL,
	"short_description" text DEFAULT '' NOT NULL,
	"full_description" text DEFAULT '' NOT NULL,
	"category" varchar(80) NOT NULL,
	"deployment" varchar(40) NOT NULL,
	"product_type" "product_type" DEFAULT 'service' NOT NULL,
	"brand" varchar(80) DEFAULT '' NOT NULL,
	"status" "content_status" DEFAULT 'draft' NOT NULL,
	"fulfilment_status" "fulfilment_status" DEFAULT 'request_pricing' NOT NULL,
	"delivery_estimate" varchar(120) DEFAULT '' NOT NULL,
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"specifications" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"requirements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"licence_type" varchar(80) DEFAULT '' NOT NULL,
	"access_duration" varchar(80) DEFAULT '' NOT NULL,
	"primary_image" varchar(500) DEFAULT '' NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"show_on_homepage" boolean DEFAULT false NOT NULL,
	"show_in_catalogue" boolean DEFAULT true NOT NULL,
	"badge" "product_badge" DEFAULT 'none' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"related_slugs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seo_title" varchar(200) DEFAULT '' NOT NULL,
	"seo_description" varchar(320) DEFAULT '' NOT NULL,
	"seo_image" varchar(500) DEFAULT '' NOT NULL,
	"seo_no_index" boolean DEFAULT false NOT NULL,
	"canonical_path" varchar(300) DEFAULT '' NOT NULL,
	"provenance" varchar(200) DEFAULT '' NOT NULL,
	"published_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_by_id" uuid,
	"updated_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug"),
	CONSTRAINT "products_sku_unique" UNIQUE("sku"),
	CONSTRAINT "products_slug_format" CHECK ("products"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"media_ref" varchar(500) NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "products_status_order_idx" ON "products" USING btree ("status","display_order");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category");--> statement-breakpoint
CREATE INDEX "products_featured_idx" ON "products" USING btree ("featured");--> statement-breakpoint
CREATE INDEX "products_archived_idx" ON "products" USING btree ("archived_at");--> statement-breakpoint
CREATE INDEX "products_updated_idx" ON "products" USING btree ("updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "product_images_position_key" ON "product_images" USING btree ("product_id","position");--> statement-breakpoint
CREATE INDEX "product_images_product_idx" ON "product_images" USING btree ("product_id");
